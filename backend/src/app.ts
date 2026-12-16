import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { config } from './config/env'; // RNF-01: entorno validado (reemplaza 'dotenv/config')

import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import productosRoutes from './routes/productos.routes';
import motosRoutes from './routes/motos.routes';
import { MantenimientoWorker } from './services/worker.service';
import pedidosRoutes from './routes/pedidos.routes';
import adminRoutes from './routes/admin.routes';
import resenasRoutes from './routes/resenas.routes';
import { authLimiter, globalLimiter } from './middlewares/rateLimit.middleware';

const app: Application = express();

// Middlewares Globales
// CORS limitado al frontend oficial (antes aceptaba cualquier origen)
app.use(cors({ origin: config.FRONTEND_URL }));
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' })); // Parseo de JSON en body (con límite de tamaño)

// Iniciar el Worker en Segundo Plano (Mantenimiento PRO).
// En las pruebas no se arranca: su tarea de cron mantendría vivo el proceso de Jest.
if (process.env.NODE_ENV !== 'test') {
  MantenimientoWorker.iniciarWorker();
}

// Detrás de un proxy/load balancer en producción: confiar en el primer hop
// para que express-rate-limit vea la IP real del cliente (X-Forwarded-For).
app.set('trust proxy', 1);

// Rate limiting: montar ANTES de las rutas.
// Limitador global laxo para toda la API.
app.use('/api', globalLimiter);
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
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Error interno del servidor',
  });
});

export default app;
