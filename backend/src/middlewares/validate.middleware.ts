import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

export const validate = (schema: ZodSchema) => 
  (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          message: 'Error de validación',
          errors: error.issues.map((err: any) => ({
            campo: err.path.join('.'),
            mensaje: err.message
          }))
        });
      }
      next(error);
    }
  };