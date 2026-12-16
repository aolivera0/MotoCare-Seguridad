import { Request, Response } from 'express';
import { MotosService } from '../services/motos.service';
import { HttpError } from '../utils/http-error';

/** Errores esperados (HttpError) con su mensaje; los demás, genéricos: su texto puede revelar la BD. */
function responderError(error: unknown, res: Response) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error('[MOTOS]', error);
  res.status(500).json({ error: 'Error interno del servidor' });
}

export class MotosController {
  static async obtenerCatalogo(req: Request, res: Response): Promise<void> {
    try {
      const catalogo = await MotosService.obtenerCatalogo();
      res.json(catalogo);
    } catch (error: any) {
      responderError(error, res);
    }
  }

  static async agregarMoto(req: Request, res: Response): Promise<void> {
    try {
      // El middleware verificarToken inyecta el usuario en req.user
      const id_usuario = (req as any).user.id_usuario; 
      const { id_catalogo_moto, kilometraje_actual } = req.body;

      if (!id_catalogo_moto || kilometraje_actual === undefined) {
        res.status(400).json({ error: 'Faltan datos requeridos (id_catalogo_moto, kilometraje_actual)' });
        return;
      }

      const nuevaMoto = await MotosService.agregarMoto(
        id_usuario, 
        parseInt(id_catalogo_moto), 
        parseInt(kilometraje_actual)
      );
      
      res.status(201).json({ 
        mensaje: 'Moto agregada exitosamente al garaje', 
        moto: nuevaMoto 
      });
    } catch (error: any) {
      responderError(error, res);
    }
  }

  static async obtenerMotos(req: Request, res: Response): Promise<void> {
    try {
      const id_usuario = (req as any).user.id_usuario;
      const motos = await MotosService.obtenerMotosUsuario(id_usuario);
      res.json(motos);
    } catch (error: any) {
      responderError(error, res);
    }
  }

  static async eliminarMoto(req: Request, res: Response): Promise<void> {
    try {
      const id_usuario = (req as any).user.id_usuario;
      const id_moto_usuario = Number(req.params.id);

      await MotosService.eliminarMoto(id_usuario, id_moto_usuario);

      res.json({
        mensaje: "Motocicleta eliminada correctamente."
      });

    } catch (error: any) {
      responderError(error, res);
    }
  }
}
