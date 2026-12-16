import { db } from '../utils/db';
import { HttpError } from '../utils/http-error';

export class ResenaService {
  /**
   * Agrega o actualiza una reseña de un comprador para un producto
   */
  static async agregarResena(id_comprador: number, id_producto: number, calificacion: number, comentario: string) {
    // Validar que el comprador haya comprado el producto
    const validacionCompra = await db.query(`
      SELECT dp.id_detalle 
      FROM "DetallePedido" dp
      JOIN "Pedido" p ON dp.id_pedido = p.id_pedido
      WHERE p.id_comprador = $1 AND dp.id_producto = $2
      LIMIT 1
    `, [id_comprador, id_producto]);

    if (validacionCompra.rows.length === 0) {
      throw new HttpError(403, 'Solo puedes calificar productos que hayas comprado.');
    }

    // Insertar (o actualizar si ya había calificado)
    const query = `
      INSERT INTO "ResenaProducto" (id_comprador, id_producto, calificacion, comentario)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT ("id_producto", "id_comprador") 
      DO UPDATE SET 
        calificacion = EXCLUDED.calificacion,
        comentario = EXCLUDED.comentario,
        fecha_creacion = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const result = await db.query(query, [id_comprador, id_producto, calificacion, comentario]);
    return result.rows[0];
  }

  /**
   * Obtiene todas las reseñas de un producto
   */
  static async obtenerResenasPorProducto(id_producto: number) {
    const query = `
      SELECT r.*, u.nombres as autor
      FROM "ResenaProducto" r
      JOIN "Usuario" u ON r.id_comprador = u.id_usuario
      WHERE r.id_producto = $1
      ORDER BY r.fecha_creacion DESC
    `;
    const result = await db.query(query, [id_producto]);
    return result.rows;
  }
}
