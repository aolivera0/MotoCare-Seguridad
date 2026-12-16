/**
 * RNF-07 · Piezas de validación y sanitización compartidas por todos los esquemas.
 * Regla general: se acepta solo lo que se espera (tipo, formato y longitud) y se
 * normaliza antes de llegar a la lógica de negocio o a la base de datos.
 */
import { z } from 'zod';

/** Identificador de la BD: entero positivo dentro del rango de INTEGER de PostgreSQL. */
export const id = z.coerce
  .number({ message: 'Debe ser un identificador numérico' })
  .int('Debe ser un identificador entero')
  .positive('Debe ser un identificador positivo')
  .max(2_147_483_647, 'Identificador fuera de rango');

/** Parámetros de ruta con un único `:id`. */
export const paramsId = z.object({ id });

/** Caracteres de control (salvo tabulador y saltos de línea), que no tienen uso legítimo en un formulario. */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

/** Texto libre: sin espacios sobrantes ni caracteres de control, y con longitud acotada. */
export const texto = (min: number, max: number) =>
  z
    .string({ message: 'Debe ser texto' })
    .trim()
    .min(min, `Debe tener al menos ${min} caracteres`)
    .max(max, `No puede superar ${max} caracteres`)
    .refine((valor) => !CONTROL.test(valor), 'Contiene caracteres no permitidos');

/**
 * Nombre o apellido de una persona: letras (con tildes y ñ), espacios, apóstrofos,
 * puntos y guiones. Rechaza etiquetas HTML y textos desmesurados.
 */
export const nombrePersona = z
  .string({ message: 'Debe ser texto' })
  .trim()
  .min(2, 'Debe tener al menos 2 caracteres')
  .max(60, 'No puede superar 60 caracteres')
  .regex(/^\p{L}[\p{L}\p{M} '’.-]*$/u, 'Solo se permiten letras, espacios, apóstrofos, puntos y guiones');

/**
 * Correo normalizado (sin espacios y en minúsculas): así Maria@MotoCare.com y
 * maria@motocare.com son la misma cuenta.
 */
export const correo = z
  .string({ message: 'Debe ser texto' })
  .trim()
  .toLowerCase()
  .max(254, 'El correo es demasiado largo')
  .email('Debe ser un correo electrónico válido');

/**
 * bcrypt solo usa los primeros 72 bytes de la contraseña: con una más larga, cualquier
 * otra que comparta esos 72 bytes también abriría la cuenta. Se cuentan bytes, no
 * caracteres, porque una ñ, una tilde o un emoji ocupan más de un byte en UTF-8.
 */
export const cabeEnBcrypt = (password: string) => Buffer.byteLength(password, 'utf8') <= 72;
export const MENSAJE_BCRYPT = 'La contraseña no puede superar 72 bytes (las tildes y la ñ cuentan doble).';
