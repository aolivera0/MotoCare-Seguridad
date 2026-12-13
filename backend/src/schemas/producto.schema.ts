import { z } from 'zod';
import { id, texto } from './common.schema';

export const crearProductoSchema = z.strictObject({
  nombre: texto(3, 120),
  // Como los datos vienen de un FormData (multipart/form-data) por la imagen,
  // todo llega como texto. Usamos z.coerce.number() para convertir el texto a número.
  precio: z.coerce
    .number({ message: 'El precio debe ser un número' })
    .positive('El precio debe ser mayor a 0')
    .max(99_999_999.99, 'El precio supera el máximo permitido'),
  stock: z.coerce
    .number({ message: 'El stock debe ser un número' })
    .int('El stock debe ser un número entero')
    .nonnegative('El stock no puede ser negativo')
    .max(100_000, 'El stock supera el máximo permitido'),
  id_categoria: id,

  // Las motos compatibles llegan como un arreglo convertido a string, ej: "[1,2,3]".
  // Antes, cualquier valor que no fuera un arreglo se descartaba en silencio y sus
  // elementos no se validaban; ahora deben ser ids válidos (máximo 50).
  motosCompatibles: z
    .string()
    .max(2000, 'Lista de motos demasiado larga')
    .optional()
    .transform((val, ctx) => {
      if (!val) return [];
      try {
        return JSON.parse(val);
      } catch {
        ctx.addIssue({ code: 'custom', message: 'motosCompatibles debe ser una lista JSON' });
        return z.NEVER;
      }
    })
    .pipe(z.array(id).max(50, 'Máximo 50 motos compatibles')),
});

export type CrearProductoInput = z.infer<typeof crearProductoSchema>;
