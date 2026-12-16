import { Request, Response, NextFunction } from 'express';
import { auditar, verificarCadena } from '../services/auditoria.service';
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
    await auditar(req, { accion: 'CAMBIO_ESTADO_USUARIO', resultado: 'EXITO', id_recurso: id as string, detalle: { estado } });
    res.status(200).json({
      success: true,
      message: `El usuario ahora está ${estado}`,
      data: usuario
    });
  } catch (error) {
    next(error);
  }
};


/**
 * RNF-10 · Verifica la integridad de toda la cadena de auditoría.
 * GET /api/admin/auditoria/verificar
 */
export const verificarAuditoria = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resultado = await verificarCadena();
    res.status(200).json({ status: 'success', data: resultado });
  } catch (error) {
    next(error);
  }
};
