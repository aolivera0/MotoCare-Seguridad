import { Request, Response } from 'express';
import { rateLimit, Options } from 'express-rate-limit';
import { config } from '../config/env';
import { auditar } from '../services/auditoria.service';

const ventanaMs = config.RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;

/**
 * Responde 429 y, solo la PRIMERA vez que una IP supera el límite en la ventana, lo deja
 * en la auditoría (RNF-10). Registrar cada rechazo permitiría a un atacante llenar el log
 * a la velocidad a la que envía peticiones.
 */
const alExceder = (limitador: string) => async (req: Request, res: Response, _next: unknown, options: Options) => {
  const info = (req as Request & { rateLimit?: { used: number; limit: number } }).rateLimit;
  if (info && info.used === info.limit + 1) {
    await auditar(req, {
      accion: 'LIMITE_EXCEDIDO',
      resultado: 'DENEGADO',
      detalle: { limitador, limite: info.limit, ventana_minutos: config.RATE_LIMIT_WINDOW_MINUTES },
    });
  }
  res.status(options.statusCode).json(options.message);
};

/** El monitor de seguridad consulta cada pocos segundos: tiene su propio límite. */
// Ruta exacta: con un simple startsWith, /api/admin/auditoriaX se saltaría los dos límites.
const RUTA_MONITOR = /^\/api\/admin\/auditoria(\/verificar)?\/?(\?|$)/;
const esMonitor = (req: Request) => req.method === 'GET' && RUTA_MONITOR.test(req.originalUrl);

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
  handler: alExceder('autenticacion'),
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
  skip: esMonitor,
  handler: alExceder('global'),
});

// Monitor de seguridad del administrador: consulta eventos cada ~2 s y la integridad cada ~4 s.
// Con el límite global (100 cada 15 min) se cortaría en minutos; aquí, 300 por minuto e IP.
export const monitorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Demasiadas peticiones. Intenta mas tarde.' },
  handler: alExceder('monitor'),
});
