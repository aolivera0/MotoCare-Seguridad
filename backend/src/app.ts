import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config/env'; // RNF-01: entorno validado (reemplaza 'dotenv/config')

import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import productosRoutes from './routes/productos.routes';
import motosRoutes from './routes/motos.routes';
import { MantenimientoWorker } from './services/worker.service';
import pedidosRoutes from './routes/pedidos.routes';
import adminRoutes from './routes/admin.routes';
import resenasRoutes from './routes/resenas.routes';
import { authLimiter, globalLimiter, monitorLimiter } from './middlewares/rateLimit.middleware';
import { HttpError } from './utils/http-error';

const app: Application = express();

// RNF-08 · 1. Cabeceras HTTP seguras (Helmet)
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://*.amazonaws.com'],
        scriptSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    noSniff: true,
    hsts: {
      maxAge: 31536000, // 1 año
      includeSubDomains: true,
      preload: true,
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Permite mostrar imágenes desde S3
  })
);

// 2. CORS restringido por lista blanca (ALLOWED_ORIGINS; por defecto, solo FRONTEND_URL)
const allowedOrigins = config.allowedOrigins;

app.use(
  cors({
    origin: (origin, callback) => {
      // Permite peticiones sin cabecera Origin (ej. curl, Postman, healthchecks) o desde orígenes autorizados
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsError: any = new Error(`Origen no permitido por la política CORS: ${origin}`);
      corsError.status = 403;
      return callback(corsError);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// 3. Parseo de JSON con límite de tamaño. Las imágenes van por multipart (multer),
//    así que ningún cuerpo JSON legítimo se acerca a 10 KB.
app.use(express.json({ limit: '10kb' }));

// Iniciar el Worker en Segundo Plano (Mantenimiento PRO).
// En las pruebas no se arranca: su tarea de cron mantendría vivo el proceso de Jest.
if (process.env.NODE_ENV !== 'test') {
  MantenimientoWorker.iniciarWorker();
}

// X-Forwarded-For lo escribe quien envía la petición. Solo se le cree cuando hay un proxy
// propio delante (TRUST_PROXY = número de saltos); si no, cualquiera evadiría el rate
// limiting cambiando esa cabecera en cada intento. Por defecto no se confía en ella.
app.set('trust proxy', config.TRUST_PROXY);

// Rate limiting: montar ANTES de las rutas.
// Limitador global laxo para toda la API.
app.use('/api', globalLimiter);
app.use('/api/admin/auditoria', monitorLimiter);
// Limitador estricto sobre los endpoints sensibles de autenticación.
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);

// Rutas
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/motos', motosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/productos/:id_producto/resenas', resenasRoutes);

// Manejo Global de Errores
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const status: number = err.status ?? err.statusCode ?? 500;

  if (status >= 500) {
    // El mensaje de un error inesperado puede contener SQL, nombres de tablas o rutas internas:
    // se registra completo en el servidor y el cliente recibe un texto genérico.
    console.error(err.stack ?? err);
    return res.status(500).json({ status: 'error', message: 'Error interno del servidor' });
  }

  // Errores esperados (origen CORS no permitido, JSON mal formado, cuerpo muy grande, HttpError):
  // una línea sin traza, para que quien los provoque en masa no llene el log.
  if (!(err instanceof HttpError)) {
    console.warn(`[HTTP ${status}] ${req.method} ${req.originalUrl}: ${err.message}`);
  }
  res.status(status).json({ status: 'error', message: err.message });
});

export default app;
