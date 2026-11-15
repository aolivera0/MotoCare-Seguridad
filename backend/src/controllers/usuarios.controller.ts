import { Request, Response, NextFunction } from 'express';

// TODO: Angel/Maicol - Implementar controlador de usuarios
export const obtenerUsuarios = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ message: 'Obtener usuarios - No implementado' });
  } catch (error) {
    next(error);
  }
};