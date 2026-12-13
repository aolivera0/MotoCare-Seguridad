import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../utils/db'; // Añadido para verificar estado en DB
import { auditar } from '../services/auditoria.service';

// Extendemos la interfaz de Request para poder inyectar el usuario validado
declare global {
  namespace Express {
    interface Request {
      user?: {
        id_usuario: number;
        rol: string;
      };
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

export const verificarToken = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization || (req.headers as any).Authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ status: 'error', message: 'No se proporcionó un token de acceso' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { id_usuario: number; rol: string };
    
    // Novedad: Verificar que el usuario no haya sido suspendido por un Admin
    const query = 'SELECT estado FROM "Usuario" WHERE id_usuario = $1';
    const result = await db.query(query, [decoded.id_usuario]);
    
    if (result.rows.length === 0) {
      // RNF-10: token bien firmado de un usuario que ya no existe
      await auditar(req, { accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO', id_usuario: decoded.id_usuario, detalle: { motivo: 'usuario inexistente' } });
      return res.status(401).json({ status: 'error', message: 'Usuario no existe' });
    }

    if (result.rows[0].estado === 'Suspendido') {
      await auditar(req, { accion: 'ACCESO_DENEGADO', resultado: 'DENEGADO', id_usuario: decoded.id_usuario, detalle: { motivo: 'cuenta suspendida' } });
      return res.status(403).json({ status: 'error', message: 'Tu cuenta ha sido suspendida. Contacta a soporte.' });
    }

    req.user = decoded; // Inyectamos el payload del token en el request
    next();
  } catch (error: any) {
    // RNF-10: se registra el motivo (firma inválida, token expirado...), nunca el token.
    console.error("JWT ERROR:", error.message);
    await auditar(req, { accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO', detalle: { motivo: error.name } });
    return res.status(401).json({ status: 'error', message: 'Token inválido o expirado' });
  }
};

// Factory function para verificar roles específicos
export const verificarRol = (rolesPermitidos: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'No autenticado' });
    }

    if (!rolesPermitidos.includes(req.user.rol)) {
      await auditar(req, {
        accion: 'ACCESO_DENEGADO',
        resultado: 'DENEGADO',
        detalle: { rol: req.user.rol, rolesPermitidos },
      });
      return res.status(403).json({ 
        status: 'error', 
        message: 'No tienes los permisos necesarios para realizar esta acción' 
      });
    }

    next();
  };
};