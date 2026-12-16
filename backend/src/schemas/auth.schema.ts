import { z } from 'zod';

// Campo opcional del token de Cloudflare Turnstile.
// El widget del frontend lo envía como "cf-turnstile-response"; aceptamos
// también "turnstileToken" por comodidad. La verificación real se hace en
// el controlador vía TurnstileService (soft-bypass si no hay secret).
const turnstileFields = {
  turnstileToken: z.string().optional(),
  'cf-turnstile-response': z.string().optional()
};

export const registerSchema = z.object({
  nombres: z.string().min(2, 'Los nombres deben tener al menos 2 caracteres'),
  apellidos: z.string().min(2, 'Los apellidos deben tener al menos 2 caracteres'),
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  // Permitimos que el frontend elija Comprador o Vendedor. No Admin.
  rol: z.enum(['Comprador', 'Vendedor'], {
    message: 'El rol debe ser Comprador o Vendedor'
  }),
  ...turnstileFields
});

export const loginSchema = z.object({
  correo: z.string().email('Debe ser un correo electrónico válido'),
  password: z.string().min(1, 'La contraseña es requerida'),
  ...turnstileFields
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