import { Request, Response, NextFunction } from 'express';
import { AdminService } from '../services/admin.service';

export const obtenerDashboardData = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const metricas = await AdminService.obtenerMetricas();
    res.status(200).json({
      success: true,
      data: metricas
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerUsuarios = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const usuarios = await AdminService.obtenerUsuarios();
    res.status(200).json({
      success: true,
      data: usuarios
    });
  } catch (error) {
    next(error);
  }
};

export const cambiarEstadoUsuario = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;
    
    if (!['Activo', 'Pendiente', 'Suspendido'].includes(estado)) {
      res.status(400).json({ message: 'Estado inválido' });
      return;
    }

    const usuario = await AdminService.cambiarEstadoUsuario(Number(id), estado);
    res.status(200).json({
      success: true,
      message: `El usuario ahora está ${estado}`,
      data: usuario
    });
  } catch (error) {
    next(error);
  }
};
