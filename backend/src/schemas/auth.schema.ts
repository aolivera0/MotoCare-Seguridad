import { z } from 'zod';
import { correo, nombrePersona, cabeEnBcrypt, MENSAJE_BCRYPT } from './common.schema';

/** Contraseña nueva (registro y restablecimiento). */
const passwordNueva = z
  .string({ message: 'La contraseña es requerida' })
  .min(6, 'La contraseña debe tener al menos 6 caracteres')
  .refine(cabeEnBcrypt, MENSAJE_BCRYPT);

// RNF-07: objetos estrictos (un campo desconocido se rechaza) y datos normalizados.
export const registerSchema = z.strictObject({
  nombres: nombrePersona,
  apellidos: nombrePersona,
  correo,
  password: passwordNueva,
  // Permitimos que el frontend elija Comprador o Vendedor. No Admin.
  rol: z.enum(['Comprador', 'Vendedor'], {
    message: 'El rol debe ser Comprador o Vendedor'
  })
});

export const loginSchema = z.strictObject({
  correo,
  password: z.string({ message: 'La contraseña es requerida' })
    .min(1, 'La contraseña es requerida')
    .refine(cabeEnBcrypt, MENSAJE_BCRYPT)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.strictObject({
  correo,
});

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(1, "Token requerido").max(2048, "Token inválido"),
  password: passwordNueva,
});
