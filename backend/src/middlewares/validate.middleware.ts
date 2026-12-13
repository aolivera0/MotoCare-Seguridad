import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';
import { auditar } from '../services/auditoria.service';

type Esquemas = { body?: ZodType; params?: ZodType; query?: ZodType };

/**
 * RNF-07 · Valida y sanitiza la entrada antes de que llegue al controlador.
 *
 * Acepta un esquema (se aplica al body, como antes) o varios: `{ body, params, query }`.
 * Si algo falla responde 400 con el campo y el motivo, sin repetir los valores recibidos.
 * El body se reemplaza por su versión validada y normalizada; params y query solo se
 * verifican (en Express 5 `req.query` es de solo lectura).
 */
export const validate = (esquemas: ZodType | Esquemas) => {
  const { body, params, query }: Esquemas = 'safeParse' in esquemas ? { body: esquemas as ZodType } : esquemas;

  return async (req: Request, res: Response, next: NextFunction) => {
    const errores: { campo: string; mensaje: string }[] = [];

    const revisar = (esquema: ZodType, datos: unknown, origen: 'body' | 'params' | 'query') => {
      const resultado = esquema.safeParse(datos ?? {});
      if (!resultado.success) {
        for (const issue of resultado.error.issues) {
          const ruta = issue.path.join('.');
          // El body conserva el formato anterior (solo la ruta del campo) por compatibilidad con el frontend.
          const campo = origen === 'body' ? ruta : [origen, ruta].filter(Boolean).join('.');
          errores.push({ campo, mensaje: issue.message });
        }
      }
      return resultado;
    };

    if (params) revisar(params, req.params, 'params');
    if (query) revisar(query, req.query, 'query');
    const cuerpo = body ? revisar(body, req.body, 'body') : undefined;

    if (errores.length > 0) {
      // RNF-10: se registran los campos rechazados, nunca los valores recibidos
      // (podrían ser contraseñas, direcciones o el propio intento de ataque).
      await auditar(req, {
        accion: 'VALIDACION_FALLIDA',
        resultado: 'FALLO',
        detalle: { campos: [...new Set(errores.map((e) => e.campo))].slice(0, 20) },
      });
      return res.status(400).json({
        status: 'error',
        message: 'Error de validación',
        errors: errores,
      });
    }

    if (cuerpo?.success) req.body = cuerpo.data;
    next();
  };
};
