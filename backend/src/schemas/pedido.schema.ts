import { z } from 'zod';
import { id, texto } from './common.schema';

const detalle = z
  .strictObject({
    id_producto: id,
    cantidad: z
      .number({ message: 'La cantidad debe ser un número' })
      .int('La cantidad debe ser un número entero')
      .min(1, 'La cantidad mínima es 1')
      .max(99, 'La cantidad máxima por producto es 99'),
    // Se acepta por compatibilidad con clientes antiguos, pero se descarta:
    // el precio siempre se toma de la base de datos (integridad de precios).
    precio_unitario: z.unknown().optional(),
  })
  .transform(({ id_producto, cantidad }) => ({ id_producto, cantidad }));

export const crearPedidoSchema = z.strictObject({
  direccion_envio: texto(10, 300),
  detalles: z
    .array(detalle, { message: 'Los detalles deben ser una lista' })
    .min(1, 'El pedido debe tener al menos un producto')
    .max(50, 'El pedido no puede tener más de 50 productos distintos')
    .refine(
      (detalles) => new Set(detalles.map((d) => d.id_producto)).size === detalles.length,
      'Hay productos repetidos en el pedido',
    ),
});

export type CrearPedidoBody = z.infer<typeof crearPedidoSchema>;
