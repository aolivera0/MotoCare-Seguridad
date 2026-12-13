import { z } from 'zod';

export const registerSchema = z.object({
  nombres: z.string().min(2, 'Los nombres deben tener al menos 2 caracteres'),
  apellidos: z.string().min(2, 'Los apellidos deben tener al menos 2 caracteres'),
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  // Permitimos que el frontend elija Comprador o Vendedor. No Admin.
  rol: z.enum(['Comprador', 'Vendedor'], {
    message: 'El rol debe ser Comprador o Vendedor'
  }),
  // Token de Cloudflare Turnstile (opcional: puede venir vacío en dev con soft-bypass).
  turnstileToken: z.string().optional(),
  'cf-turnstile-response': z.string().optional()
});

export const loginSchema = z.object({
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(1, 'La contraseña es requerida'),
  // Token de Cloudflare Turnstile (opcional: puede venir vacío en dev con soft-bypass).
  turnstileToken: z.string().optional(),
  'cf-turnstile-response': z.string().optional()
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  correo: z.string().email("Debe ser un correo válido"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token requerido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
});