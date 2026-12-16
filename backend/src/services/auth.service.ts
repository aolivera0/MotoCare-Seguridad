import { db } from '../utils/db';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { RegisterInput, LoginInput } from '../schemas/auth.schema';
import { MailService } from './mail.service';
import { config } from '../config/env';
import { generarTokenAleatorio, sha256Hex } from '../utils/crypto';
import { HttpError } from '../utils/http-error';
import type { TipoToken } from '../middlewares/auth.middleware';

// RNF-01: los secretos vienen de config (validados al arrancar). Ya no existen
// 'fallback_secret' ni 'fallback_reset_secret'. JWT_RESET_SECRET desaparece:
// la recuperación ya no usa JWT sino tokens opacos guardados con hash (RNF-08).
const JWT_EXPIRES_IN = '24h'; // 24 horas
const MFA_TOKEN_EXPIRES_IN = '5m'; // RNF-14: ventana para escribir el código TOTP
const BCRYPT_COST = 10;

/**
 * Hash bcrypt de una contraseña que nadie conoce. Se usa cuando el correo no
 * existe para que el login tarde lo mismo y no revele qué correos están
 * registrados (enumeración de usuarios por tiempo de respuesta).
 */
const HASH_SEÑUELO = bcrypt.hashSync(generarTokenAleatorio(16), BCRYPT_COST);

/** Mensaje idéntico para correo inexistente, contraseña errónea y cuenta bloqueada (anti-enumeración). */
export const CREDENCIALES_INVALIDAS = 'Credenciales incorrectas';

/**
 * Login rechazado. Al cliente siempre le llega el mismo 401 y el mismo mensaje;
 * `motivo` es solo para el registro de auditoría (RNF-10), que sí distingue los casos
 * para poder detectar fuerza bruta y cuentas bloqueadas.
 */
export class CredencialesInvalidasError extends HttpError {
  constructor(
    public readonly motivo: 'correo no registrado' | 'contraseña incorrecta' | 'cuenta bloqueada' | 'bloqueo activado',
  ) {
    super(401, CREDENCIALES_INVALIDAS);
  }
}

export interface UsuarioToken {
  id_usuario: number;
  rol: string;
  token_version: number;
}

export class AuthService {
  // Bloqueo por fuerza bruta a nivel de cuenta: 5 contraseñas erróneas seguidas → 15 minutos.
  static readonly MAX_INTENTOS = 5;
  static readonly MINUTOS_BLOQUEO = 15;

  // -------------------------------------------------------------------------
  // Emisión de tokens
  // -------------------------------------------------------------------------

  /** JWT de sesión. Incluye `tv` (token_version) para poder revocarlo (RNF-08). */
  static emitirSesion(usuario: UsuarioToken): string {
    return jwt.sign(
      { id_usuario: usuario.id_usuario, rol: usuario.rol, tv: usuario.token_version, typ: 'sesion' as TipoToken },
      config.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN, algorithm: 'HS256' }
    );
  }

  /** RNF-14: token temporal (5 min) que solo permite completar el segundo factor. */
  static emitirTokenMfa(usuario: UsuarioToken, typ: Extract<TipoToken, 'mfa_verificar' | 'mfa_configurar'>): string {
    return jwt.sign(
      { id_usuario: usuario.id_usuario, rol: usuario.rol, tv: usuario.token_version, typ },
      config.JWT_MFA_SECRET, // clave DISTINTA a la de sesión
      { expiresIn: MFA_TOKEN_EXPIRES_IN, algorithm: 'HS256' }
    );
  }

  /** Datos públicos del usuario (nunca hashes ni secretos TOTP). */
  static async obtenerUsuarioPublico(id_usuario: number) {
    const r = await db.query(
      `SELECT id_usuario, nombres, apellidos, correo, rol, estado, created_at, totp_habilitado, token_version
         FROM "Usuario" WHERE id_usuario = $1`,
      [id_usuario]
    );
    return r.rows[0];
  }

  // -------------------------------------------------------------------------
  // Registro
  // -------------------------------------------------------------------------
  static async register(data: RegisterInput) {
    const usuarioExistente = await db.query(
      'SELECT id_usuario FROM "Usuario" WHERE lower(correo) = $1',
      [data.correo]
    );

    if (usuarioExistente.rows.length > 0) {
      throw new Error('El correo electrónico ya está registrado');
    }

    const salt = await bcrypt.genSalt(BCRYPT_COST);
    const hashedPassword = await bcrypt.hash(data.password, salt);

    const estado = data.rol === 'Vendedor' ? 'Pendiente' : 'Activo';

    const result = await db.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_usuario, nombres, apellidos, correo, rol, estado, created_at`,
      [data.nombres, data.apellidos, data.correo, hashedPassword, data.rol, estado]
    );

    return result.rows[0];
  }

  // -------------------------------------------------------------------------
  // Login (primer factor) — RNF-14 decide si hace falta el segundo factor
  // -------------------------------------------------------------------------
  /**
   * Respuestas posibles:
   *  a) { usuario, token }                                  → sin 2FA, sesión completa.
   *  b) { mfa_requerido: true, mfa_token }                  → tiene 2FA: pedir código.
   *  c) { mfa_configuracion_requerida: true, mfa_token }    → rol obligado (Admin) sin 2FA:
   *                                                           debe enrolarse antes de entrar.
   */
  static async login(data: LoginInput) {
    const result = await db.query(
      `SELECT id_usuario, nombres, apellidos, correo, password_hash, rol, estado, created_at,
              token_version, totp_habilitado,
              coalesce(bloqueado_hasta > CURRENT_TIMESTAMP, false) AS bloqueada
         FROM "Usuario" WHERE lower(correo) = $1`,
      [data.correo]
    );

    const usuario = result.rows[0];

    // Se compara SIEMPRE contra un hash (real o señuelo) para igualar tiempos: ni un correo
    // inexistente ni una cuenta bloqueada responden más rápido que una contraseña errónea.
    const passwordValida = await bcrypt.compare(data.password, usuario?.password_hash ?? HASH_SEÑUELO);
    if (!usuario) {
      throw new CredencialesInvalidasError('correo no registrado');
    }

    // Cuenta bloqueada: se niega el acceso aunque la contraseña sea correcta, con la misma respuesta.
    if (usuario.bloqueada) {
      throw new CredencialesInvalidasError('cuenta bloqueada');
    }

    if (!passwordValida) {
      // Contraseña incorrecta: se suma el fallo y se bloquea al llegar al umbral en un solo UPDATE.
      // Leer el contador y escribirlo en pasos separados permitía que intentos en paralelo leyeran
      // todos el mismo valor y nunca se llegara al bloqueo. Aquí Postgres serializa las filas: cada
      // UPDATE suma sobre el resultado del anterior. Si otro intento ya bloqueó la cuenta, no hay fila.
      const fallo = await db.query(
        `UPDATE "Usuario"
            SET intentos_fallidos = CASE WHEN intentos_fallidos + 1 >= $2 THEN 0 ELSE intentos_fallidos + 1 END,
                bloqueado_hasta   = CASE WHEN intentos_fallidos + 1 >= $2
                                         THEN CURRENT_TIMESTAMP + make_interval(mins => $3)
                                         ELSE bloqueado_hasta END
          WHERE id_usuario = $1
            AND (bloqueado_hasta IS NULL OR bloqueado_hasta <= CURRENT_TIMESTAMP)
          RETURNING coalesce(bloqueado_hasta > CURRENT_TIMESTAMP, false) AS bloqueada`,
        [usuario.id_usuario, AuthService.MAX_INTENTOS, AuthService.MINUTOS_BLOQUEO]
      );
      if (fallo.rows.length === 0) throw new CredencialesInvalidasError('cuenta bloqueada');
      throw new CredencialesInvalidasError(fallo.rows[0].bloqueada ? 'bloqueo activado' : 'contraseña incorrecta');
    }

    // Contraseña correcta: limpiar el contador, salvo que otro intento haya bloqueado la cuenta
    // mientras se verificaba la contraseña (en ese caso tampoco se entra).
    const limpio = await db.query(
      `UPDATE "Usuario" SET intentos_fallidos = 0, bloqueado_hasta = NULL
        WHERE id_usuario = $1 AND (bloqueado_hasta IS NULL OR bloqueado_hasta <= CURRENT_TIMESTAMP)
        RETURNING id_usuario`,
      [usuario.id_usuario]
    );
    if (limpio.rows.length === 0) throw new CredencialesInvalidasError('cuenta bloqueada');

    if (usuario.estado === 'Suspendido') {
      throw new HttpError(403, 'Tu cuenta ha sido suspendida. Contacta a soporte.');
    }

    if (usuario.totp_habilitado) {
      return { mfa_requerido: true, mfa_token: AuthService.emitirTokenMfa(usuario, 'mfa_verificar') };
    }

    if (config.mfaRequiredRoles.includes(usuario.rol)) {
      return {
        mfa_configuracion_requerida: true,
        mfa_token: AuthService.emitirTokenMfa(usuario, 'mfa_configurar'),
      };
    }

    const { password_hash, token_version, bloqueada, ...usuarioSinPassword } = usuario;
    return { usuario: usuarioSinPassword, token: AuthService.emitirSesion(usuario) };
  }

  // -------------------------------------------------------------------------
  // RNF-08 · Recuperación de contraseña con tokens de un solo uso
  // -------------------------------------------------------------------------

  /**
   * Solicitud de recuperación.
   * - Si el correo no existe, no hace nada (el controlador responde IGUAL).
   * - Genera 256 bits aleatorios; en BD guarda SOLO su SHA-256 y la expiración.
   * - Anula los tokens pendientes anteriores del usuario: solo vale el último enlace.
   * - El token en claro sale únicamente dentro del correo.
   */
  static async forgotPassword(correo: string): Promise<void> {
    const result = await db.query(
      `SELECT id_usuario, nombres, correo FROM "Usuario" WHERE lower(correo) = $1`,
      [correo]
    );

    if (result.rows.length === 0) {
      return;
    }

    const usuario = result.rows[0];
    const token = generarTokenAleatorio(32); // 43 caracteres base64url
    const tokenHash = sha256Hex(token);
    const ttl = config.RESET_TOKEN_TTL_MINUTES;

    const client = await db.connect();
    try {
      await client.query('BEGIN');
      // Anula enlaces anteriores todavía vigentes.
      await client.query(
        `UPDATE "TokenRecuperacion" SET usado_en = CURRENT_TIMESTAMP
          WHERE id_usuario = $1 AND usado_en IS NULL`,
        [usuario.id_usuario]
      );
      // Limpieza: borra tokens que vencieron hace más de un día.
      await client.query(
        `DELETE FROM "TokenRecuperacion" WHERE expira_en < CURRENT_TIMESTAMP - INTERVAL '1 day'`
      );
      // La expiración la calcula PostgreSQL para no depender del reloj del proceso Node.
      await client.query(
        `INSERT INTO "TokenRecuperacion" (id_usuario, token_hash, expira_en)
         VALUES ($1, $2, CURRENT_TIMESTAMP + make_interval(mins => $3))`,
        [usuario.id_usuario, tokenHash, ttl]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const enlace = `${config.FRONTEND_URL}/reset-password?token=${token}`;
    await MailService.enviarRecuperacionPassword(usuario.correo, usuario.nombres, enlace, ttl);
  }

  /**
   * Restablecimiento.
   * 1. Se calcula el SHA-256 del token recibido y se busca por hash.
   * 2. Un ÚNICO UPDATE atómico lo marca como usado solo si (a) existe,
   *    (b) no se ha usado y (c) no ha vencido. Si dos peticiones llegan a la vez
   *    con el mismo token, PostgreSQL deja pasar solo una (bloqueo de fila).
   * 3. Se cambia la contraseña, se incrementa token_version (invalida todos los
   *    JWT emitidos antes) y se anulan los demás tokens pendientes del usuario.
   * Todo dentro de una transacción: o se aplica completo o nada.
   */
  static async resetPassword(token: string, password: string): Promise<{ id_usuario: number; correo: string }> {
    const tokenHash = sha256Hex(token);
    // bcrypt se calcula ANTES de abrir la transacción para no retener bloqueos.
    const hash = await bcrypt.hash(password, await bcrypt.genSalt(BCRYPT_COST));

    const client = await db.connect();
    try {
      await client.query('BEGIN');

      const consumido = await client.query(
        `UPDATE "TokenRecuperacion"
            SET usado_en = CURRENT_TIMESTAMP
          WHERE token_hash = $1
            AND usado_en IS NULL
            AND expira_en > CURRENT_TIMESTAMP
        RETURNING id_usuario`,
        [tokenHash]
      );

      if (consumido.rowCount === 0) {
        await client.query('ROLLBACK');
        // Mensaje único: no se revela si el token no existe, ya se usó o venció.
        throw new HttpError(400, 'El enlace de recuperación no es válido o ha expirado. Solicita uno nuevo.');
      }

      const idUsuario = consumido.rows[0].id_usuario;

      const actualizado = await client.query(
        `UPDATE "Usuario"
            SET password_hash = $1,
                token_version = token_version + 1
          WHERE id_usuario = $2
        RETURNING id_usuario, correo`,
        [hash, idUsuario]
      );

      await client.query(
        `UPDATE "TokenRecuperacion" SET usado_en = CURRENT_TIMESTAMP
          WHERE id_usuario = $1 AND usado_en IS NULL`,
        [idUsuario]
      );

      await client.query('COMMIT');
      // RNF-10: el controlador registra el cambio de contraseña con este usuario.
      return actualizado.rows[0] as { id_usuario: number; correo: string };
    } catch (error) {
      if (!(error instanceof HttpError)) await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
