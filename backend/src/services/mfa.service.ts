/**
 * ============================================================================
 *  RNF-14 · Autenticación de doble factor (TOTP, RFC 6238)
 * ============================================================================
 *  Ciclo de vida del segundo factor:
 *
 *   1. configurar()  → genera secreto de 160 bits, lo guarda CIFRADO como
 *                      "pendiente" y devuelve el QR (otpauth://) para escanearlo.
 *   2. activar()     → el usuario demuestra que lo escaneó enviando un código
 *                      válido. El secreto pasa a "activo" y se generan 10
 *                      códigos de respaldo (se muestran UNA vez, se guardan con HMAC).
 *   3. verificar()   → en cada login, tras la contraseña, se exige un código TOTP
 *                      o un código de respaldo.
 *   4. desactivar()  → requiere contraseña + código. Prohibido para roles
 *                      obligados (Admin).
 *
 *  Defensas incluidas:
 *   - Anti-reutilización: se guarda el último paso de 30 s aceptado; un código
 *     de un paso igual o anterior se rechaza aunque siga dentro de la ventana.
 *   - Anti-fuerza-bruta: 5 fallos consecutivos bloquean la verificación 15 min
 *     (sin bloqueo, 10^6 combinaciones se agotan en minutos).
 *   - Secreto cifrado con AES-256-GCM y ligado al id del usuario (AAD).
 * ============================================================================
 */
import QRCode from 'qrcode';
import bcrypt from 'bcrypt';
import { db } from '../utils/db';
import { config } from '../config/env';
import { HttpError } from '../utils/http-error';
import { cifrar, descifrar, generarCodigoRespaldo, hashCodigoRespaldo } from '../utils/crypto';
import { construirOtpauthUri, generarSecretoTotp, verificarTotp } from '../utils/totp';

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;
const NUM_CODIGOS_RESPALDO = 10;

/** AAD del cifrado: ata el secreto cifrado a la fila de su dueño. */
const aad = (idUsuario: number) => `usuario:${idUsuario}:totp`;

/**
 * Descifra el secreto TOTP. Si la etiqueta GCM no valida (dato alterado en la
 * BD, clave rotada o fila copiada a otro usuario) responde un error controlado
 * sin detalles criptográficos y deja el detalle solo en el log del servidor.
 */
const descifrarSecreto = (cifrado: string, idUsuario: number): string => {
  try {
    return descifrar(cifrado, aad(idUsuario));
  } catch {
    console.error(`[MFA] Integridad del secreto TOTP comprometida para el usuario ${idUsuario}`);
    throw new HttpError(500, 'No fue posible verificar el segundo factor. Contacta a soporte.');
  }
};

type Queryable = { query: (text: string, params?: any[]) => Promise<any> };

export interface CodigoSegundoFactor {
  codigo?: string;          // 6 dígitos de la app autenticadora
  codigo_respaldo?: string; // XXXXX-XXXXX
}

export class MfaService {
  static esObligatorio(rol: string): boolean {
    return config.mfaRequiredRoles.includes(rol);
  }

  /** Estado del 2FA para la pantalla "Seguridad de la cuenta". */
  static async estado(idUsuario: number, rol: string) {
    const r = await db.query(
      `SELECT u.totp_habilitado,
              (SELECT COUNT(*)::int FROM "CodigoRespaldo" c
                WHERE c.id_usuario = u.id_usuario AND c.usado_en IS NULL) AS codigos_restantes
         FROM "Usuario" u WHERE u.id_usuario = $1`,
      [idUsuario]
    );
    return {
      habilitado: r.rows[0]?.totp_habilitado ?? false,
      obligatorio: MfaService.esObligatorio(rol),
      codigos_respaldo_restantes: r.rows[0]?.codigos_restantes ?? 0,
    };
  }

  // -------------------------------------------------------------------------
  // 1. Enrolamiento: generar secreto + QR
  // -------------------------------------------------------------------------
  static async configurar(idUsuario: number) {
    const r = await db.query('SELECT correo, totp_habilitado FROM "Usuario" WHERE id_usuario = $1', [idUsuario]);
    const usuario = r.rows[0];
    if (!usuario) throw new HttpError(404, 'Usuario no encontrado');
    if (usuario.totp_habilitado) {
      throw new HttpError(409, 'La verificación en dos pasos ya está activa. Desactívala antes de configurarla de nuevo.');
    }

    const secreto = generarSecretoTotp(); // 160 bits en Base32
    await db.query('UPDATE "Usuario" SET totp_secreto_pendiente = $1 WHERE id_usuario = $2', [
      cifrar(secreto, aad(idUsuario)),
      idUsuario,
    ]);

    const otpauthUri = construirOtpauthUri(secreto, usuario.correo, config.TOTP_ISSUER);
    // El QR se genera en el servidor como data URL: el secreto no viaja a
    // servicios externos de generación de QR.
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { errorCorrectionLevel: 'M', margin: 1, width: 240 });

    return {
      qr_data_url: qrDataUrl,
      otpauth_uri: otpauthUri,
      // Para escribirlo a mano si la cámara no funciona. Agrupado de 4 en 4.
      secreto_manual: secreto.match(/.{1,4}/g)!.join(' '),
    };
  }

  // -------------------------------------------------------------------------
  // 2. Activación: confirmar con un código y emitir códigos de respaldo
  // -------------------------------------------------------------------------
  static async activar(idUsuario: number, codigo: string): Promise<string[]> {
    await MfaService.comprobarBloqueo(idUsuario);

    const r = await db.query('SELECT totp_secreto_pendiente FROM "Usuario" WHERE id_usuario = $1', [idUsuario]);
    const pendiente: string | null = r.rows[0]?.totp_secreto_pendiente;
    if (!pendiente) throw new HttpError(400, 'Primero genera el código QR de configuración.');

    const paso = verificarTotp(descifrarSecreto(pendiente, idUsuario), codigo);
    if (paso === null) {
      await MfaService.registrarFallo(idUsuario);
      throw new HttpError(401, 'El código no es válido. Revisa la hora de tu teléfono e inténtalo de nuevo.');
    }

    const codigos = Array.from({ length: NUM_CODIGOS_RESPALDO }, generarCodigoRespaldo);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE "Usuario"
            SET totp_secreto_cifrado = totp_secreto_pendiente,
                totp_secreto_pendiente = NULL,
                totp_habilitado = true,
                totp_ultimo_paso = $2,
                totp_intentos_fallidos = 0,
                totp_bloqueado_hasta = NULL
          WHERE id_usuario = $1`,
        [idUsuario, paso.toString()]
      );
      await MfaService.reemplazarCodigos(client, idUsuario, codigos);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    return codigos; // única vez que salen en claro
  }

  // -------------------------------------------------------------------------
  // 3. Verificación en el login
  // -------------------------------------------------------------------------
  static async verificar(idUsuario: number, entrada: CodigoSegundoFactor): Promise<void> {
    await MfaService.comprobarBloqueo(idUsuario);
    const ok = entrada.codigo_respaldo
      ? await MfaService.consumirCodigoRespaldo(idUsuario, entrada.codigo_respaldo)
      : await MfaService.consumirCodigoTotp(idUsuario, entrada.codigo ?? '');

    if (!ok) {
      await MfaService.registrarFallo(idUsuario);
      throw new HttpError(401, 'Código de verificación inválido');
    }
    await db.query(
      'UPDATE "Usuario" SET totp_intentos_fallidos = 0, totp_bloqueado_hasta = NULL WHERE id_usuario = $1',
      [idUsuario]
    );
  }

  // -------------------------------------------------------------------------
  // 4. Desactivar / regenerar códigos
  // -------------------------------------------------------------------------
  static async desactivar(idUsuario: number, rol: string, password: string, entrada: CodigoSegundoFactor) {
    if (MfaService.esObligatorio(rol)) {
      throw new HttpError(403, 'Para tu rol la verificación en dos pasos es obligatoria y no se puede desactivar.');
    }
    const r = await db.query('SELECT password_hash, totp_habilitado FROM "Usuario" WHERE id_usuario = $1', [idUsuario]);
    if (!r.rows[0]?.totp_habilitado) throw new HttpError(400, 'La verificación en dos pasos no está activa.');
    if (!(await bcrypt.compare(password, r.rows[0].password_hash))) {
      throw new HttpError(401, 'Contraseña incorrecta');
    }
    await MfaService.verificar(idUsuario, entrada); // exige también un código válido

    await db.query(
      `UPDATE "Usuario"
          SET totp_habilitado = false, totp_secreto_cifrado = NULL, totp_secreto_pendiente = NULL,
              totp_ultimo_paso = NULL, totp_intentos_fallidos = 0, totp_bloqueado_hasta = NULL
        WHERE id_usuario = $1`,
      [idUsuario]
    );
    await db.query('DELETE FROM "CodigoRespaldo" WHERE id_usuario = $1', [idUsuario]);
  }

  static async regenerarCodigos(idUsuario: number, codigo: string): Promise<string[]> {
    await MfaService.verificar(idUsuario, { codigo });
    const codigos = Array.from({ length: NUM_CODIGOS_RESPALDO }, generarCodigoRespaldo);
    await MfaService.reemplazarCodigos(db, idUsuario, codigos);
    return codigos;
  }

  // -------------------------------------------------------------------------
  // Auxiliares
  // -------------------------------------------------------------------------

  /**
   * Verifica el TOTP y lo "consume": el UPDATE solo prospera si el paso es
   * MAYOR que el último aceptado. Así un código interceptado no se puede
   * reutilizar aunque siga dentro de su ventana de 30-90 s (CP-30).
   */
  private static async consumirCodigoTotp(idUsuario: number, codigo: string): Promise<boolean> {
    const r = await db.query('SELECT totp_secreto_cifrado FROM "Usuario" WHERE id_usuario = $1', [idUsuario]);
    const cifrado: string | null = r.rows[0]?.totp_secreto_cifrado;
    if (!cifrado) return false;

    const paso = verificarTotp(descifrarSecreto(cifrado, idUsuario), codigo);
    if (paso === null) return false;

    const upd = await db.query(
      `UPDATE "Usuario" SET totp_ultimo_paso = $2
        WHERE id_usuario = $1 AND (totp_ultimo_paso IS NULL OR totp_ultimo_paso < $2)`,
      [idUsuario, paso.toString()]
    );
    return upd.rowCount === 1;
  }

  /** Marca como usado un código de respaldo; un segundo uso no encuentra fila. */
  private static async consumirCodigoRespaldo(idUsuario: number, codigo: string): Promise<boolean> {
    const upd = await db.query(
      `UPDATE "CodigoRespaldo" SET usado_en = CURRENT_TIMESTAMP
        WHERE id_usuario = $1 AND codigo_hash = $2 AND usado_en IS NULL`,
      [idUsuario, hashCodigoRespaldo(codigo)]
    );
    return upd.rowCount === 1;
  }

  private static async reemplazarCodigos(q: Queryable, idUsuario: number, codigos: string[]) {
    await q.query('DELETE FROM "CodigoRespaldo" WHERE id_usuario = $1', [idUsuario]);
    for (const c of codigos) {
      await q.query('INSERT INTO "CodigoRespaldo" (id_usuario, codigo_hash) VALUES ($1, $2)', [
        idUsuario,
        hashCodigoRespaldo(c),
      ]);
    }
  }

  private static async comprobarBloqueo(idUsuario: number) {
    const r = await db.query(
      `SELECT CEIL(EXTRACT(EPOCH FROM (totp_bloqueado_hasta - CURRENT_TIMESTAMP)))::int AS segundos
         FROM "Usuario" WHERE id_usuario = $1 AND totp_bloqueado_hasta > CURRENT_TIMESTAMP`,
      [idUsuario]
    );
    if (r.rows.length > 0) {
      const minutos = Math.ceil(r.rows[0].segundos / 60);
      throw new HttpError(429, `Demasiados códigos incorrectos. Intenta de nuevo en ${minutos} minuto(s).`);
    }
  }

  /** Suma un fallo; al llegar a MAX_INTENTOS bloquea MINUTOS_BLOQUEO y reinicia el contador. */
  private static async registrarFallo(idUsuario: number) {
    await db.query(
      `UPDATE "Usuario"
          SET totp_intentos_fallidos = CASE WHEN totp_intentos_fallidos + 1 >= $2 THEN 0 ELSE totp_intentos_fallidos + 1 END,
              totp_bloqueado_hasta  = CASE WHEN totp_intentos_fallidos + 1 >= $2
                                           THEN CURRENT_TIMESTAMP + make_interval(mins => $3)
                                           ELSE totp_bloqueado_hasta END
        WHERE id_usuario = $1`,
      [idUsuario, MAX_INTENTOS, MINUTOS_BLOQUEO]
    );
  }
}
