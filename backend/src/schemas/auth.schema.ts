import { z } from 'zod';

export const passwordPolicy = z
  .string()
  .min(10, 'La contraseña debe tener mínimo 10 caracteres.')
  .max(72, 'La contraseña no puede superar los 72 caracteres.')
  .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula.')
  .regex(/[a-z]/, 'Debe incluir al menos una letra minúscula.')
  .regex(/[0-9]/, 'Debe incluir al menos un número.')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir al menos un carácter especial (!@#$%^&*).');

export const registerSchema = z.object({
  nombres: z.string().min(2, 'Los nombres deben tener al menos 2 caracteres'),
  apellidos: z.string().min(2, 'Los apellidos deben tener al menos 2 caracteres'),
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: passwordPolicy,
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

export const forgotPasswordSchema = z.object({
  correo: z.string().email("Debe ser un correo válido"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token requerido"),
  password: passwordPolicy,
});
