import { z } from 'zod';

export const registerSchema = z.object({
  nombres: z.string().min(2, 'Los nombres deben tener al menos 2 caracteres'),
  apellidos: z.string().min(2, 'Los apellidos deben tener al menos 2 caracteres'),
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  // Permitimos que el frontend elija Comprador o Vendedor. No Admin.
  rol: z.enum(['Comprador', 'Vendedor'], {
    message: 'El rol debe ser Comprador o Vendedor'
  })
});

export const loginSchema = z.object({
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(1, 'La contraseña es requerida')
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.strictObject({
  correo: z.string().email("Debe ser un correo válido"),
});

/**
 * RNF-08: el token de recuperación es exactamente 32 bytes en base64url
 * (43 caracteres [A-Za-z0-9_-]). Cualquier otra forma se rechaza antes de
 * tocar la base de datos.
 */
export const resetPasswordSchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "El enlace de recuperación no es válido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres").max(72, "Máximo 72 caracteres"),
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
    password: z.string().min(1, 'La contraseña es requerida'),
    codigo: codigoTotp.optional(),
    codigo_respaldo: codigoRespaldo.optional(),
  })
  .refine((d) => Boolean(d.codigo) !== Boolean(d.codigo_respaldo), {
    message: 'Envía un código de 6 dígitos o un código de respaldo',
    path: ['codigo'],
  });
