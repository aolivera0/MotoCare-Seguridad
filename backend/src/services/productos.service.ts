import { db, pool } from '../utils/db';
import { HttpError } from '../utils/http-error';
import { CrearProductoInput } from '../schemas/producto.schema';

export class ProductoService {
  /**
   * Crea un nuevo producto, lo asocia al vendedor y registra las motos compatibles.
   * Regla de negocio: Todo producto inicia con estado_moderacion = 'Pendiente'
   */
  static async crearProducto(data: CrearProductoInput, id_vendedor: number, imagen_url: string | null) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const insertProductoQuery = `
        INSERT INTO "Producto" (nombre, precio, stock, id_categoria, id_vendedor, imagen_url, estado_moderacion)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;
      const productoResult = await client.query(insertProductoQuery, [
        data.nombre,
        data.precio,
        data.stock,
        data.id_categoria,
        id_vendedor,
        imagen_url,
        'Pendiente'
      ]);
      
      const producto = productoResult.rows[0];

      // Si el vendedor seleccionó motos con las que el repuesto es compatible, las guardamos
      if (data.motosCompatibles && data.motosCompatibles.length > 0) {
        for (const id_moto of data.motosCompatibles) {
          const insertCompatibilidadQuery = `
            INSERT INTO "ProductoCompatibilidad" (id_producto, id_catalogo_moto)
            VALUES ($1, $2)
            ON CONFLICT DO NOTHING
          `;
          await client.query(insertCompatibilidadQuery, [producto.id_producto, id_moto]);
        }
      }
      
      await client.query('COMMIT');
      return producto;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Actualiza la imagen de un producto. Verifica que pertenezca al vendedor.
   */
  static async actualizarImagen(id_producto: number, id_vendedor: number, imagen_url: string) {
    const query = `
      UPDATE "Producto"
      SET imagen_url = $1
      WHERE id_producto = $2 AND id_vendedor = $3
      RETURNING *
    `;
    const result = await db.query(query, [imagen_url, id_producto, id_vendedor]);
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Producto no encontrado o no tienes permisos para editarlo');
    }
    return result.rows[0];
  }

  /**
   * Obtiene todos los productos (aprobados y pendientes) de un vendedor específico.
   */
  static async obtenerProductosPorVendedor(id_vendedor: number) {
    const query = `
      SELECT 
        p.*,
        row_to_json(c.*) as categoria,
        COALESCE(
          json_agg(
            json_build_object(
              'id_producto', pc.id_producto,
              'id_catalogo_moto', pc.id_catalogo_moto,
              'catalogo_moto', row_to_json(cm.*)
            )
          ) FILTER (WHERE pc.id_catalogo_moto IS NOT NULL), '[]'
        ) as compatibilidad
      FROM "Producto" p
      LEFT JOIN "Categoria" c ON p.id_categoria = c.id_categoria
      LEFT JOIN "ProductoCompatibilidad" pc ON p.id_producto = pc.id_producto
      LEFT JOIN "CatalogoMoto" cm ON pc.id_catalogo_moto = cm.id_catalogo_moto
      WHERE p.id_vendedor = $1
      GROUP BY p.id_producto, c.id_categoria
      ORDER BY p.id_producto DESC
    `;
    const result = await db.query(query, [id_vendedor]);
    return result.rows;
  }

  /**
   * Obtiene el catálogo público de productos. 
   * Regla de negocio: Solo retorna productos que hayan sido 'Aprobados' por un Admin.
   */
  static async obtenerProductosPublicos() {
    const query = `
      SELECT 
        p.*,
        row_to_json(c.*) as categoria,

        COALESCE(r.rating_promedio, 0) AS rating_promedio,
        COALESCE(r.cantidad_resenas, 0) AS cantidad_resenas,
        COALESCE(
          json_agg(
            json_build_object(
              'id_producto', pc.id_producto,
              'id_catalogo_moto', pc.id_catalogo_moto,
              'catalogo_moto', row_to_json(cm.*)
            )
          ) FILTER (WHERE pc.id_catalogo_moto IS NOT NULL), '[]'
        ) as compatibilidad
      FROM "Producto" p
      LEFT JOIN "Categoria" c ON p.id_categoria = c.id_categoria
      LEFT JOIN "ProductoCompatibilidad" pc ON p.id_producto = pc.id_producto
      LEFT JOIN "CatalogoMoto" cm ON pc.id_catalogo_moto = cm.id_catalogo_moto
      LEFT JOIN (
          SELECT
              id_producto,
              ROUND(AVG(calificacion)::numeric, 1)::float AS rating_promedio,
              COUNT(*)::int AS cantidad_resenas
          FROM "ResenaProducto"
          GROUP BY id_producto
      ) r
      ON p.id_producto = r.id_producto
      WHERE p.estado_moderacion = 'Aprobado'
      GROUP BY
          p.id_producto,
          c.id_categoria,
          r.rating_promedio,
          r.cantidad_resenas

      ORDER BY p.id_producto DESC;
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  /**
   * Obtiene la lista de productos pendientes de moderación.
   * Solo accesible por el administrador.
   */
  static async obtenerProductosPendientes() {
    const query = `
      SELECT 
        p.*,
        row_to_json(c.*) as categoria,
        row_to_json(u.*) as vendedor,
        COALESCE(
          json_agg(
            json_build_object(
              'id_producto', pc.id_producto,
              'id_catalogo_moto', pc.id_catalogo_moto,
              'catalogo_moto', row_to_json(cm.*)
            )
          ) FILTER (WHERE pc.id_catalogo_moto IS NOT NULL), '[]'
        ) as compatibilidad
      FROM "Producto" p
      LEFT JOIN "Categoria" c ON p.id_categoria = c.id_categoria
      LEFT JOIN "Usuario" u ON p.id_vendedor = u.id_usuario
      LEFT JOIN "ProductoCompatibilidad" pc ON p.id_producto = pc.id_producto
      LEFT JOIN "CatalogoMoto" cm ON pc.id_catalogo_moto = cm.id_catalogo_moto
      WHERE p.estado_moderacion = 'Pendiente'
      GROUP BY p.id_producto, c.id_categoria, u.id_usuario
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  /**
   * Cambia el estado de un producto a 'Aprobado'.
   * Solo accesible por el administrador.
   */
  static async aprobarProducto(id_producto: number) {
    const query = `
      UPDATE "Producto"
      SET estado_moderacion = 'Aprobado'
      WHERE id_producto = $1
      RETURNING *
    `;
    const result = await db.query(query, [id_producto]);
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Producto no encontrado');
    }
    return result.rows[0];
  }

  /**
   * Obtiene todas las categorías de repuestos.
   */
  static async obtenerCategorias() {
    const result = await db.query('SELECT * FROM "Categoria" ORDER BY nombre ASC');
    return result.rows;
  }

/**
 * Elimina un producto con sus compatibilidades y reseñas, en una sola transacción.
 * Un vendedor solo puede eliminar sus propios productos; el administrador, cualquiera.
 * Si el producto no existe o es de otro vendedor responde lo mismo (404), para no
 * confirmar a un vendedor qué productos ajenos existen.
 */
static async eliminarProducto(id_producto: number, solicitante: { id_usuario: number; rol: string }) {
  // Una transacción necesita una sola conexión: con db.query cada sentencia podía ir por
  // una conexión distinta del pool, y BEGIN/COMMIT no protegían nada.
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const producto = await client.query(
      'SELECT id_vendedor FROM "Producto" WHERE id_producto = $1 FOR UPDATE',
      [id_producto]
    );
    const esDelSolicitante = producto.rows[0]?.id_vendedor === solicitante.id_usuario;
    if (producto.rows.length === 0 || (solicitante.rol !== 'Admin' && !esDelSolicitante)) {
      throw new HttpError(404, 'Producto no encontrado');
    }

    await client.query('DELETE FROM "ProductoCompatibilidad" WHERE id_producto = $1', [id_producto]);
    await client.query('DELETE FROM "ResenaProducto" WHERE id_producto = $1', [id_producto]);
    const result = await client.query(
      'DELETE FROM "Producto" WHERE id_producto = $1 RETURNING *',
      [id_producto]
    );

    await client.query('COMMIT');
    return result.rows[0];
  } catch (error: any) {
    await client.query('ROLLBACK');
    if (error.code === '23503') {
      throw new HttpError(409, 'No se puede eliminar el producto porque ya hace parte de uno o más pedidos.');
    }
    throw error;
  } finally {
    client.release();
  }
}
}
