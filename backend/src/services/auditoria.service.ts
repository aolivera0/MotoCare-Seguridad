/**
 * RNF-10 · Registro de auditoría con integridad (cadena HMAC-SHA256).
 *
 * Cada registro guarda el HMAC del anterior (`hmac_prev`) y su propio HMAC, calculado con
 * una clave que solo conoce la aplicación (AUDIT_HMAC_KEY). Si alguien con acceso a la
 * base de datos cambia, borra o inserta un registro, la cadena deja de cuadrar desde ese
 * punto y `verificarCadena()` lo señala. Sin la clave no puede recalcular los HMAC para
 * ocultarlo. El contrato completo está en tests/README.md.
 */
import crypto from 'crypto';
import { Request } from 'express';
import { db } from '../utils/db';

export type AccionAuditoria =
  | 'LOGIN'
  | 'REGISTRO'
  | 'SOLICITUD_RECUPERACION'
  | 'CAMBIO_PASSWORD'
  | 'TOKEN_INVALIDO'
  | 'ACCESO_DENEGADO'
  | 'VALIDACION_FALLIDA'
  | 'CAMBIO_ESTADO_USUARIO'
  | 'PRODUCTO_CREADO'
  | 'PRODUCTO_APROBADO'
  | 'PRODUCTO_ELIMINADO'
  | 'PRODUCTO_IMAGEN'
  | 'PEDIDO_CREADO'
  | 'PAGO_CONFIRMADO';

export type ResultadoAuditoria = 'EXITO' | 'FALLO' | 'DENEGADO';

export interface EventoAuditoria {
  accion: AccionAuditoria;
  resultado: ResultadoAuditoria;
  id_usuario?: number | null;
  correo?: string | null;
  recurso?: string | null;
  id_recurso?: string | number | null;
  ip?: string;
  user_agent?: string;
  /** Datos adicionales. Nunca contraseñas, tokens, direcciones ni otros datos personales. */
  detalle?: Record<string, unknown> | null;
}

interface FilaAuditoria {
  id: number;
  fecha: string;
  id_usuario: number | null;
  correo: string | null;
  accion: string;
  recurso: string | null;
  id_recurso: string | null;
  resultado: string;
  ip: string;
  user_agent: string;
  detalle: string | null;
  hmac_prev: string;
  hmac: string;
}

const GENESIS = '0'.repeat(64);
/** Identificador del candado de PostgreSQL que serializa las inserciones (cualquier entero fijo). */
const CANDADO_AUDITORIA = 7_210_010;
const MAX_TEXTO = 512;

/**
 * Lee y valida la clave HMAC: 32 bytes en hexadecimal (64 caracteres).
 * Se genera con `openssl rand -hex 32` y se guarda en el .env, nunca en el repositorio.
 */
export function claveHmac(): Buffer {
  const hex = process.env.AUDIT_HMAC_KEY ?? '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      'AUDIT_HMAC_KEY no está configurada o no es válida: debe tener 64 caracteres hexadecimales (genérala con `openssl rand -hex 32`).',
    );
  }
  return Buffer.from(hex, 'hex');
}

/** Serialización canónica de los campos firmados. El orden es parte del contrato. */
const canonico = (f: Omit<FilaAuditoria, 'hmac_prev' | 'hmac'>) =>
  JSON.stringify([
    f.id, f.fecha, f.id_usuario, f.correo, f.accion, f.recurso,
    f.id_recurso, f.resultado, f.ip, f.user_agent, f.detalle,
  ]);

const calcularHmac = (clave: Buffer, hmacPrev: string, fila: Omit<FilaAuditoria, 'hmac_prev' | 'hmac'>) =>
  crypto.createHmac('sha256', clave).update(hmacPrev + canonico(fila)).digest('hex');

/** Recorta textos que vienen del cliente (user-agent, correo) para que no inflen el log. */
const acotar = (valor: string | null | undefined) =>
  valor == null ? null : valor.length > MAX_TEXTO ? valor.slice(0, MAX_TEXTO) : valor;

/**
 * Agrega un registro al final de la cadena.
 *
 * Toda la operación ocurre dentro de una transacción con un candado exclusivo
 * (`pg_advisory_xact_lock`): dos peticiones simultáneas no pueden leer el mismo
 * `hmac_prev` y bifurcar la cadena. El candado se libera solo al terminar la transacción.
 */
export async function registrarEvento(evento: EventoAuditoria): Promise<void> {
  const clave = claveHmac();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [CANDADO_AUDITORIA]);

    const id = Number((await client.query(`SELECT nextval(pg_get_serial_sequence('"Auditoria"', 'id')) AS id`)).rows[0].id);
    const anterior = await client.query('SELECT hmac FROM "Auditoria" ORDER BY id DESC LIMIT 1');
    const hmacPrev: string = anterior.rows[0]?.hmac ?? GENESIS;

    const fila = {
      id,
      fecha: new Date().toISOString(),
      id_usuario: evento.id_usuario ?? null,
      correo: acotar(evento.correo),
      accion: evento.accion,
      recurso: acotar(evento.recurso),
      id_recurso: evento.id_recurso == null ? null : String(evento.id_recurso),
      resultado: evento.resultado,
      ip: acotar(evento.ip) ?? '',
      user_agent: acotar(evento.user_agent) ?? '',
      detalle: evento.detalle ? JSON.stringify(evento.detalle) : null,
    };
    const hmac = calcularHmac(clave, hmacPrev, fila);

    await client.query(
      `INSERT INTO "Auditoria"
         (id, fecha, id_usuario, correo, accion, recurso, id_recurso, resultado, ip, user_agent, detalle, hmac_prev, hmac)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [fila.id, fila.fecha, fila.id_usuario, fila.correo, fila.accion, fila.recurso, fila.id_recurso,
        fila.resultado, fila.ip, fila.user_agent, fila.detalle, hmacPrev, hmac],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Registra un evento a partir de la petición HTTP: toma IP, user-agent, método y ruta,
 * y el usuario autenticado si lo hay.
 *
 * Si el registro falla, la petición sigue su curso y el error queda en la consola del
 * servidor: una caída del log no debe dejar a los usuarios sin servicio.
 */
export async function auditar(req: Request, evento: Omit<EventoAuditoria, 'ip' | 'user_agent' | 'recurso'>) {
  try {
    await registrarEvento({
      id_usuario: req.user?.id_usuario ?? null,
      ...evento,
      // Solo método y ruta, sin query string: ahí podría viajar un token.
      recurso: `${req.method} ${req.baseUrl}${req.path}`,
      ip: req.ip ?? req.socket?.remoteAddress ?? '',
      user_agent: req.get('user-agent') ?? '',
    });
  } catch (error: any) {
    console.error(`[AUDITORÍA] No se pudo registrar ${evento.accion}: ${error.message}`);
  }
}

/**
 * Recorre la cadena completa y comprueba cada registro contra el anterior que realmente
 * existe. Un registro modificado falla en sí mismo; uno borrado, en el siguiente.
 */
export async function verificarCadena() {
  const clave = claveHmac();
  const { rows } = await db.query('SELECT * FROM "Auditoria" ORDER BY id');

  let hmacAnterior = GENESIS;
  for (const fila of rows as FilaAuditoria[]) {
    const esperado = calcularHmac(clave, hmacAnterior, fila);
    const hmacValido =
      fila.hmac.length === esperado.length && crypto.timingSafeEqual(Buffer.from(fila.hmac), Buffer.from(esperado));
    if (fila.hmac_prev !== hmacAnterior || !hmacValido) {
      return { integra: false, total: rows.length, primerRegistroInvalido: fila.id };
    }
    hmacAnterior = fila.hmac;
  }
  return { integra: true, total: rows.length, primerRegistroInvalido: null };
}
