import { z } from 'zod';

export const crearProductoSchema = z.object({
  nombre: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
  // Como los datos vienen de un FormData (multipart/form-data) por la imagen,
  // todo llega como texto. Usamos z.coerce.number() para convertir el texto a número.
  precio: z.coerce.number().positive('El precio debe ser mayor a 0'),
  stock: z.coerce.number().int().nonnegative('El stock no puede ser negativo'),
  id_categoria: z.coerce.number().int().positive('Debe seleccionar una categoría válida'),
  
  // Las motos compatibles llegarán como un arreglo convertido a string ej: "[1,2,3]"
  motosCompatibles: z.string().optional().transform((val) => {
    if (!val) return [];
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })
});

export type CrearProductoInput = z.infer<typeof crearProductoSchema>;