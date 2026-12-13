import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import 'dotenv/config'; // Maneja las variables de entorno automáticamente

import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import productosRoutes from './routes/productos.routes';
import motosRoutes from './routes/motos.routes';
import { MantenimientoWorker } from './services/worker.service';
import pedidosRoutes from './routes/pedidos.routes';
import adminRoutes from './routes/admin.routes';
import resenasRoutes from './routes/resenas.routes';

const app: Application = express();

// 1. Cabeceras HTTP seguras (Helmet)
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

// 2. CORS restringido por lista blanca
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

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

// 3. Parseo de JSON con límite de tamaño
app.use(express.json({ limit: '100kb' }));

// Iniciar el Worker en Segundo Plano (Mantenimiento PRO)
MantenimientoWorker.iniciarWorker();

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
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Error interno del servidor',
  });
});

export default app;
