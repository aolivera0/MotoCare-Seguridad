/** RNF-07 · Esquemas de reseñas, garaje de motos y administración de usuarios. */
import { z } from 'zod';
import { id, texto } from './common.schema';

export const resenaParamsSchema = z.object({ id_producto: id });

export const crearResenaSchema = z.strictObject({
  calificacion: z
    .number({ message: 'La calificación debe ser un número' })
    .int('La calificación debe ser un número entero')
    .min(1, 'La calificación debe estar entre 1 y 5 estrellas')
    .max(5, 'La calificación debe estar entre 1 y 5 estrellas'),
  comentario: texto(0, 1000).optional(),
});

export const agregarMotoSchema = z.strictObject({
  id_catalogo_moto: id,
  kilometraje_actual: z.coerce
    .number({ message: 'El kilometraje debe ser un número' })
    .int('El kilometraje debe ser un número entero')
    .min(0, 'El kilometraje no puede ser negativo')
    .max(1_000_000, 'El kilometraje no puede superar 1.000.000 km'),
});

export const cambiarEstadoUsuarioSchema = z.strictObject({
  estado: z.enum(['Activo', 'Pendiente', 'Suspendido'], { message: 'Estado inválido' }),
});

/** Monitor de seguridad (RNF-10): `?desde=<id>&limite=<1..200>`. */
export const consultaAuditoriaSchema = z.strictObject({
  desde: z.coerce.number().int().min(0).optional(),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});
