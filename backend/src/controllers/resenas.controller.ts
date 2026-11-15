import { Request, Response, NextFunction } from 'express';
import { ResenaService } from '../services/resenas.service';

export const agregarResena = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id_comprador = req.user!.id_usuario;
    const { id_producto } = req.params;
    const { calificacion, comentario } = req.body;

    if (!calificacion || calificacion < 1 || calificacion > 5) {
      return res.status(400).json({ message: 'La calificación debe estar entre 1 y 5 estrellas' });
    }

    const resena = await ResenaService.agregarResena(id_comprador, Number(id_producto), calificacion, comentario);
    
    res.status(201).json({
      success: true,
      message: 'Gracias por dejar tu reseña',
      data: resena
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerResenas = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id_producto } = req.params;
    const resenas = await ResenaService.obtenerResenasPorProducto(Number(id_producto));
    
    res.status(200).json({
      success: true,
      data: resenas
    });
  } catch (error) {
    next(error);
  }
};
