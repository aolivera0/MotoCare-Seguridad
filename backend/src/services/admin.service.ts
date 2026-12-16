import { db } from '../utils/db';
import { HttpError } from '../utils/http-error';

export class AdminService {
  /**
   * Obtiene las métricas globales para el dashboard del administrador
   */
  static async obtenerMetricas() {
    // 1. Total de usuarios registrados (por rol)
    const usuariosResult = await db.query(`
      SELECT rol, COUNT(*) as total 
      FROM "Usuario" 
      GROUP BY rol
    `);
    
    // 2. Ingresos totales (Suma de todos los pedidos)
    const ingresosResult = await db.query(`
      SELECT SUM(total_pago) as ingresos_totales, COUNT(*) as total_pedidos
      FROM "Pedido"
    `);

    // 3. Resumen del inventario global
    const inventarioResult = await db.query(`
      SELECT 
        estado_moderacion, 
        COUNT(*) as total_productos,
        SUM(stock) as stock_total
      FROM "Producto"
      GROUP BY estado_moderacion
    `);

    return {
      usuarios: usuariosResult.rows,
      finanzas: ingresosResult.rows[0],
      inventario: inventarioResult.rows
    };
  }

  /**
   * Obtiene la lista completa de usuarios para su administración
   */
  static async obtenerUsuarios() {
    const query = `
      SELECT id_usuario, nombres, apellidos, correo, rol, estado, created_at
      FROM "Usuario"
      WHERE rol != 'Admin'
      ORDER BY created_at DESC
    `;
    const result = await db.query(query);
    return result.rows;
  }

  /**
   * Cambia el estado de un usuario (Ej: de Activo a Suspendido)
   */
  static async cambiarEstadoUsuario(id_usuario: number, nuevo_estado: 'Activo' | 'Pendiente' | 'Suspendido') {
    const query = `
      UPDATE "Usuario"
      SET estado = $1
      WHERE id_usuario = $2 AND rol != 'Admin'
      RETURNING id_usuario, nombres, estado
    `;
    const result = await db.query(query, [nuevo_estado, id_usuario]);
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Usuario no encontrado o no puede ser modificado');
    }
    return result.rows[0];
  }
}
