/**
 * ============================================================================
 *  Primitivas criptográficas de MotoCare (solo módulo nativo `crypto` de Node)
 * ============================================================================
 *  Se usan en:
 *   - RNF-08: tokens de recuperación aleatorios + hash SHA-256.
 *   - RNF-14: cifrado AES-256-GCM del secreto TOTP y HMAC de códigos de respaldo.
 *
 *  Principios aplicados:
 *   - Aleatoriedad SOLO desde crypto.randomBytes (CSPRNG del sistema operativo),
 *     nunca Math.random().
 *   - Comparaciones de valores secretos en tiempo constante (timingSafeEqual).
 *   - Separación de claves: de la clave maestra DATA_ENCRYPTION_KEY se derivan
 *     subclaves independientes con HKDF-SHA256 para cada propósito.
 * ============================================================================
 */
import crypto from 'crypto';
import { config } from '../config/env';

// ---------------------------------------------------------------------------
// Tokens aleatorios y hash
// ---------------------------------------------------------------------------

/**
 * Genera un token opaco de `bytes` bytes (por defecto 32 = 256 bits) codificado
 * en base64url (seguro para URLs, sin '+', '/' ni '='). 32 bytes → 43 caracteres.
 */
export const generarTokenAleatorio = (bytes = 32): string =>
  crypto.randomBytes(bytes).toString('base64url');

/** SHA-256 en hexadecimal (64 caracteres). */
export const sha256Hex = (valor: string): string =>
  crypto.createHash('sha256').update(valor, 'utf8').digest('hex');

/** Compara dos cadenas en tiempo constante (evita ataques de temporización). */
export const igualdadSegura = (a: string, b: string): boolean => {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

// ---------------------------------------------------------------------------
// Derivación de subclaves (HKDF-SHA256, RFC 5869)
// ---------------------------------------------------------------------------

/**
 * Deriva una subclave de 32 bytes a partir de DATA_ENCRYPTION_KEY para un
 * propósito concreto (`info`). Comprometer una subclave no revela la maestra
 * ni las demás subclaves.
 */
const derivarSubclave = (info: string): Buffer =>
  Buffer.from(crypto.hkdfSync('sha256', config.dataEncryptionKey, Buffer.alloc(0), info, 32));

const CLAVE_CIFRADO_TOTP = derivarSubclave('motocare/v1/totp-secret-encryption');
const CLAVE_HMAC_RESPALDO = derivarSubclave('motocare/v1/backup-code-hmac');

// ---------------------------------------------------------------------------
// Cifrado autenticado AES-256-GCM
// ---------------------------------------------------------------------------

const VERSION_CIFRADO = 'v1';
const IV_BYTES = 12;   // 96 bits: tamaño recomendado por NIST SP 800-38D para GCM
const TAG_BYTES = 16;  // 128 bits: etiqueta de autenticación completa

/**
 * Cifra `textoPlano` con AES-256-GCM.
 * Formato de salida: `v1:<iv base64>:<tag base64>:<cifrado base64>`
 *  - IV aleatorio NUEVO en cada llamada (reutilizar un IV con la misma clave
 *    rompe la confidencialidad y la integridad de GCM).
 *  - `aad` (datos asociados) liga el cifrado a su dueño: un secreto copiado a
 *    la fila de otro usuario no se puede descifrar allí.
 *  - El prefijo de versión permite rotar la clave/algoritmo en el futuro.
 */
export const cifrar = (textoPlano: string, aad: string): string => {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', CLAVE_CIFRADO_TOTP, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const cifrado = Buffer.concat([cipher.update(textoPlano, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION_CIFRADO, iv.toString('base64'), tag.toString('base64'), cifrado.toString('base64')].join(':');
};

/**
 * Descifra un valor producido por `cifrar`. Lanza error si el texto fue
 * alterado, si el AAD no coincide o si la clave es distinta (GCM lo detecta).
 */
export const descifrar = (empaquetado: string, aad: string): string => {
  const [version, ivB64, tagB64, datosB64] = empaquetado.split(':');
  if (version !== VERSION_CIFRADO || !ivB64 || !tagB64 || datosB64 === undefined) {
    throw new Error('Formato de dato cifrado no reconocido');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', CLAVE_CIFRADO_TOTP, Buffer.from(ivB64, 'base64'), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(datosB64, 'base64')), decipher.final()]).toString('utf8');
};

// ---------------------------------------------------------------------------
// Códigos de respaldo
// ---------------------------------------------------------------------------

/**
 * Alfabeto Base32 de Crockford: 32 símbolos (5 bits cada uno) sin las letras
 * ambiguas I, L, O, U. Al ser exactamente 32, `byte & 31` no introduce sesgo.
 */
const ALFABETO_RESPALDO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Genera un código de respaldo de 10 caracteres con formato XXXXX-XXXXX
 * (10 × 5 bits = 50 bits de entropía). Se muestra al usuario UNA sola vez.
 */
export const generarCodigoRespaldo = (): string => {
  const bytes = crypto.randomBytes(10);
  const chars = Array.from(bytes, (b) => ALFABETO_RESPALDO[b & 31]);
  return `${chars.slice(0, 5).join('')}-${chars.slice(5).join('')}`;
};

/** Normaliza lo que escribe el usuario: mayúsculas, sin espacios ni guiones. */
export const normalizarCodigoRespaldo = (codigo: string): string =>
  codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Hash con clave (HMAC-SHA256) del código de respaldo. A diferencia de un SHA-256
 * simple, sin la clave del servidor no se puede atacar por fuerza bruta un
 * volcado de la tabla CodigoRespaldo.
 */
export const hashCodigoRespaldo = (codigo: string): string =>
  crypto.createHmac('sha256', CLAVE_HMAC_RESPALDO).update(normalizarCodigoRespaldo(codigo)).digest('hex');
