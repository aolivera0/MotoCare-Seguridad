import rateLimit from 'express-rate-limit';

// Limitador estricto para rutas de autenticación (login, register, recuperación).
// Protege contra fuerza bruta por IP: 5 intentos cada 15 minutos.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Demasiados intentos. Intenta mas tarde.',
  },
});

// Limitador global más laxo para toda la API: 100 peticiones cada 15 minutos por IP.
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Demasiadas peticiones. Intenta mas tarde.',
  },
});
