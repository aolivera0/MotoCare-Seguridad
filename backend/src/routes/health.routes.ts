import { Router, Request, Response } from 'express';
import { db } from '../utils/db';

const router = Router();

router.get('/health', async (req: Request, res: Response) => {
  try {
    // Validamos conexión a BD
    await db.query('SELECT 1');
    res.status(200).json({ 
      status: 'ok', 
      message: 'MotoCare API is running', 
      database: 'connected' 
    });
  } catch (error) {
    // El detalle (puede incluir host/usuario de la BD) queda solo en el servidor.
    console.error('Database connection failed:', error instanceof Error ? error.message : error);
    res.status(500).json({ 
      status: 'error', 
      message: 'MotoCare API is running, but database connection failed'
    });
  }
});

export default router;