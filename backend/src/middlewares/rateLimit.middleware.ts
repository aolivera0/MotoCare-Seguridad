import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env';

const ventanaMs = config.RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;

// Limitador estricto para rutas de autenticación (login, register, recuperación).
// Protege contra fuerza bruta por IP: 5 intentos cada 15 minutos (configurable en .env).
export const authLimiter = rateLimit({
  windowMs: ventanaMs, // RATE_LIMIT_WINDOW_MINUTES (15 por defecto)
  max: config.RATE_LIMIT_AUTH_MAX, // 5 por defecto
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Demasiados intentos. Intenta mas tarde.',
  },
});

// Limitador global más laxo para toda la API: 100 peticiones cada 15 minutos por IP.
export const globalLimiter = rateLimit({
  windowMs: ventanaMs, // RATE_LIMIT_WINDOW_MINUTES (15 por defecto)
  max: config.RATE_LIMIT_GLOBAL_MAX, // 100 por defecto
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Demasiadas peticiones. Intenta mas tarde.',
  },
});
