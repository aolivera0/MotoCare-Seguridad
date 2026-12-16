import { z } from 'zod';
import { correo, nombrePersona, cabeEnBcrypt, MENSAJE_BCRYPT } from './common.schema';
import { esPasswordComun, MENSAJE_PASSWORD_COMUN } from '../utils/passwords-comunes';

/**
 * RNF-01 · Token de Cloudflare Turnstile. Opcional en el esquema: sin TURNSTILE_SECRET
 * (desarrollo) el widget no se muestra; con él, el controlador exige un token válido.
 */
const turnstileToken = z.string().max(2048, 'Token anti-bot inválido').optional();

/**
 * RNF-02 · Política de contraseñas para toda contraseña NUEVA (registro y restablecimiento):
 * mínimo 10 caracteres, con mayúscula, minúscula, número y carácter especial.
 * El máximo se mide en bytes y no en caracteres: bcrypt solo usa los primeros 72 bytes,
 * y una ñ o una tilde ocupan dos (ver cabeEnBcrypt). Tampoco se aceptan contraseñas comunes
 * con adornos, como Password123! (ver utils/passwords-comunes).
 */
export const passwordPolicy = z
  .string({ message: 'La contraseña es requerida' })
  .min(10, 'La contraseña debe tener mínimo 10 caracteres.')
  .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula.')
  .regex(/[a-z]/, 'Debe incluir al menos una letra minúscula.')
  .regex(/[0-9]/, 'Debe incluir al menos un número.')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir al menos un carácter especial (!@#$%^&*).')
  .refine(cabeEnBcrypt, MENSAJE_BCRYPT)
  .refine((p) => !esPasswordComun(p), MENSAJE_PASSWORD_COMUN);

// RNF-07: objetos estrictos (un campo desconocido se rechaza) y datos normalizados.
export const registerSchema = z.strictObject({
  nombres: nombrePersona,
  apellidos: nombrePersona,
  correo,
  password: passwordPolicy,
  // Permitimos que el frontend elija Comprador o Vendedor. No Admin.
  rol: z.enum(['Comprador', 'Vendedor'], {
    message: 'El rol debe ser Comprador o Vendedor'
  }),
  turnstileToken,
});

export const loginSchema = z.strictObject({
  correo,
  password: z.string({ message: 'La contraseña es requerida' })
    .min(1, 'La contraseña es requerida')
    .refine(cabeEnBcrypt, MENSAJE_BCRYPT),
  turnstileToken,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.strictObject({
  correo,
  turnstileToken,
});

/**
 * RNF-08: el token de recuperación es exactamente 32 bytes en base64url
 * (43 caracteres [A-Za-z0-9_-]). Cualquier otra forma se rechaza antes de
 * tocar la base de datos.
 */
export const resetPasswordSchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "El enlace de recuperación no es válido"),
  password: passwordPolicy,
});

// ---------------------------------------------------------------------------
// RNF-14 · Doble factor
// ---------------------------------------------------------------------------
const codigoTotp = z.string().regex(/^\d{6}$/, 'El código debe tener 6 dígitos');
const codigoRespaldo = z
  .string()
  .regex(/^[0-9A-Za-z]{5}-?[0-9A-Za-z]{5}$/, 'El código de respaldo tiene el formato XXXXX-XXXXX');

/** Exactamente uno de los dos: código TOTP o código de respaldo. */
export const segundoFactorSchema = z
  .strictObject({ codigo: codigoTotp.optional(), codigo_respaldo: codigoRespaldo.optional() })
  .refine((d) => Boolean(d.codigo) !== Boolean(d.codigo_respaldo), {
    message: 'Envía un código de 6 dígitos o un código de respaldo',
    path: ['codigo'],
  });

export const activarMfaSchema = z.strictObject({ codigo: codigoTotp });

export const desactivarMfaSchema = z
  .strictObject({
    password: z.string().min(1, 'La contraseña es requerida').refine(cabeEnBcrypt, MENSAJE_BCRYPT),
    codigo: codigoTotp.optional(),
    codigo_respaldo: codigoRespaldo.optional(),
  })
  .refine((d) => Boolean(d.codigo) !== Boolean(d.codigo_respaldo), {
    message: 'Envía un código de 6 dígitos o un código de respaldo',
    path: ['codigo'],
  });
