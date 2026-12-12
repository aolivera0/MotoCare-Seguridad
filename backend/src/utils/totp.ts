/**
 * ============================================================================
 *  RNF-14 · Implementación de TOTP (RFC 6238) sobre HOTP (RFC 4226)
 * ============================================================================
 *  Se implementa directamente con `crypto` para que el algoritmo sea visible y
 *  auditable en el proyecto. Compatible con Google Authenticator, Microsoft
 *  Authenticator, Authy, 1Password, etc. (SHA-1, 6 dígitos, periodo de 30 s).
 *
 *  HOTP(K, C) = Truncar( HMAC-SHA1(K, C) ) mod 10^d
 *  TOTP(K, T) = HOTP(K, floor((T - T0) / X))     con T0 = 0, X = 30 s
 *
 *  La validación se probó contra los vectores oficiales del Apéndice B de la
 *  RFC 6238 (ver scripts/security-tests.ts).
 * ============================================================================
 */
import crypto from 'crypto';

export const TOTP_PERIODO_S = 30;
export const TOTP_DIGITOS = 6;
/** Tolerancia de ±1 intervalo (±30 s) para compensar desfase de reloj del teléfono. */
export const TOTP_VENTANA = 1;
/** 20 bytes = 160 bits: tamaño recomendado por la RFC 4226 §4 (R6) para HMAC-SHA1. */
export const TOTP_SECRETO_BYTES = 20;

// ---------------------------------------------------------------------------
// Base32 (RFC 4648) — formato en que las apps autenticadoras reciben el secreto
// ---------------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Encode = (buf: Buffer): string => {
  let bits = 0;
  let valor = 0;
  let salida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += B32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) salida += B32[(valor << (5 - bits)) & 31];
  return salida;
};

export const base32Decode = (texto: string): Buffer => {
  const limpio = texto.toUpperCase().replace(/=+$/, '').replace(/\s/g, '');
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const c of limpio) {
    const idx = B32.indexOf(c);
    if (idx === -1) throw new Error('Carácter Base32 inválido');
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

// ---------------------------------------------------------------------------
// Núcleo HOTP / TOTP
// ---------------------------------------------------------------------------

/** Genera un secreto TOTP aleatorio de 160 bits, en Base32. */
export const generarSecretoTotp = (): string => base32Encode(crypto.randomBytes(TOTP_SECRETO_BYTES));

/** HOTP (RFC 4226 §5.3): HMAC-SHA1 + truncamiento dinámico. */
export const hotp = (secreto: Buffer, contador: bigint, digitos = TOTP_DIGITOS, algoritmo = 'sha1'): string => {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(contador); // contador de 8 bytes big-endian
  const hmac = crypto.createHmac(algoritmo, secreto).update(msg).digest();
  // Truncamiento dinámico: los 4 bits bajos del último byte indican el offset.
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binario =
    ((hmac[offset] & 0x7f) << 24) | // se descarta el bit de signo
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return (binario % 10 ** digitos).toString().padStart(digitos, '0');
};

/** Intervalo (paso) de tiempo actual: floor(unixSeconds / 30). */
export const pasoActual = (ahoraMs = Date.now()): bigint => BigInt(Math.floor(ahoraMs / 1000 / TOTP_PERIODO_S));

/** Código TOTP para un instante dado (útil en pruebas). */
export const generarTotp = (secretoBase32: string, ahoraMs = Date.now()): string =>
  hotp(base32Decode(secretoBase32), pasoActual(ahoraMs));

/**
 * Verifica un código TOTP dentro de la ventana ±TOTP_VENTANA.
 * Devuelve el PASO en que coincidió (para registrar el último usado y así
 * impedir reutilizar el mismo código) o `null` si no coincide.
 * La comparación es en tiempo constante.
 */
export const verificarTotp = (secretoBase32: string, codigo: string, ahoraMs = Date.now()): bigint | null => {
  if (!/^\d{6}$/.test(codigo)) return null;
  const secreto = base32Decode(secretoBase32);
  const actual = pasoActual(ahoraMs);
  let encontrado: bigint | null = null;
  // Se recorren TODOS los pasos de la ventana (sin cortar al primer acierto)
  // para que el tiempo de respuesta no revele en qué paso coincidió.
  for (let d = -TOTP_VENTANA; d <= TOTP_VENTANA; d++) {
    const paso = actual + BigInt(d);
    const esperado = Buffer.from(hotp(secreto, paso));
    if (crypto.timingSafeEqual(esperado, Buffer.from(codigo)) && encontrado === null) encontrado = paso;
  }
  return encontrado;
};

/**
 * URI estándar `otpauth://` (formato Key Uri de Google Authenticator) que se
 * codifica en el QR. Contiene el secreto: solo se muestra una vez al enrolar.
 */
export const construirOtpauthUri = (secretoBase32: string, cuenta: string, emisor: string): string => {
  const etiqueta = encodeURIComponent(`${emisor}:${cuenta}`);
  const params = new URLSearchParams({
    secret: secretoBase32,
    issuer: emisor,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITOS),
    period: String(TOTP_PERIODO_S),
  });
  return `otpauth://totp/${etiqueta}?${params.toString()}`;
};
