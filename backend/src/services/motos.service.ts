import { db } from '../utils/db';
import { HttpError } from '../utils/http-error';

export class MotosService {
  /**
   * Obtiene el catálogo maestro de motos disponibles
   */
  static async obtenerCatalogo() {
    const result = await db.query('SELECT * FROM "CatalogoMoto" ORDER BY marca, modelo');
    return result.rows;
  }

  /**
   * Agrega una moto al garaje del usuario
   */
  static async agregarMoto(id_usuario: number, id_catalogo_moto: number, kilometraje_actual: number) {
    const query = `
      INSERT INTO "MotoUsuario" (id_usuario, id_catalogo_moto, kilometraje_actual, updated_at)
      VALUES ($1, $2, $3, NOW())
      RETURNING *
    `;
    const result = await db.query(query, [id_usuario, id_catalogo_moto, kilometraje_actual]);
    return result.rows[0];
  }

  /**
   * Obtiene todas las motos del garaje de un usuario junto con la info del catálogo
   */
  static async obtenerMotosUsuario(id_usuario: number) {
    const query = `
      SELECT mu.id_moto_usuario, mu.kilometraje_actual, mu.updated_at,
             cm.id_catalogo_moto, cm.marca, cm.modelo, cm.anio, cm.cilindraje
      FROM "MotoUsuario" mu
      JOIN "CatalogoMoto" cm ON mu.id_catalogo_moto = cm.id_catalogo_moto
      WHERE mu.id_usuario = $1
      ORDER BY mu.updated_at DESC
    `;
    const result = await db.query(query, [id_usuario]);
    return result.rows;
  }

    /**
   * Elimina una moto del garaje del usuario
   */
  static async eliminarMoto(id_usuario: number, id_moto_usuario: number) {
    const query = `
      DELETE FROM "MotoUsuario"
      WHERE id_moto_usuario = $1
        AND id_usuario = $2
      RETURNING *;
    `;

    const result = await db.query(query, [id_moto_usuario, id_usuario]);

    if (result.rowCount === 0) {
      throw new HttpError(404, "La motocicleta no existe o no pertenece al usuario.");
    }

    return result.rows[0];
  }
}
