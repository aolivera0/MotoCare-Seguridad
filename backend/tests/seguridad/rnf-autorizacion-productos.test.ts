/**
 * Autorización sobre productos: un vendedor solo puede eliminar sus propios productos.
 * El administrador puede eliminar cualquiera (moderación).
 */
import bcrypt from 'bcrypt';
import { api, bd, CUENTAS, CLAVE_VALIDA, login, unico, esperarEstado, cerrarConexiones } from '../helpers';

const UA = 'motocare-test/autorizacion-productos';

/** Crea un vendedor activo y devuelve su id y un JWT suyo. */
async function crearVendedor() {
  const correo = `vendedor.${unico()}@prueba.com`;
  const r = await bd.query(
    `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
     VALUES ('Vendedor', 'Prueba', $1, $2, 'Vendedor', 'Activo') RETURNING id_usuario`,
    [correo, await bcrypt.hash(CLAVE_VALIDA, 4)],
  );
  return { id: r.rows[0].id_usuario as number, token: await login({ correo, password: CLAVE_VALIDA }, UA) };
}

async function crearProducto(idVendedor: number) {
  const r = await bd.query(
    `INSERT INTO "Producto" (id_vendedor, id_categoria, nombre, precio, stock, estado_moderacion)
     VALUES ($1, (SELECT min(id_categoria) FROM "Categoria"), 'Filtro de prueba', 25000, 3, 'Aprobado')
     RETURNING id_producto`,
    [idVendedor],
  );
  return r.rows[0].id_producto as number;
}

const existe = async (id: number) =>
  (await bd.query('SELECT 1 FROM "Producto" WHERE id_producto = $1', [id])).rows.length === 1;

const eliminar = (id: number, token: string) =>
  api().delete(`/api/productos/${id}`).set('Authorization', `Bearer ${token}`).set('User-Agent', UA);

let duena: { id: number; token: string };
let otro: { id: number; token: string };

beforeAll(async () => {
  duena = await crearVendedor();
  otro = await crearVendedor();
});

afterAll(cerrarConexiones);

describe('Eliminación de productos', () => {
  test('Z-01 · Un vendedor no puede eliminar el producto de otro vendedor', async () => {
    const id = await crearProducto(duena.id);

    const res = await eliminar(id, otro.token);

    // 404 y no 403: la respuesta no confirma que el producto exista.
    esperarEstado(res, 404);
    expect(await existe(id)).toBe(true);
    const log = await bd.query(
      `SELECT resultado FROM "Auditoria" WHERE accion = 'PRODUCTO_ELIMINADO' AND id_recurso = $1`, [String(id)],
    );
    expect(log.rows).toEqual([{ resultado: 'DENEGADO' }]);
  });

  test('Z-02 · El vendedor dueño sí puede eliminar su producto', async () => {
    const id = await crearProducto(duena.id);

    esperarEstado(await eliminar(id, duena.token), 200);
    expect(await existe(id)).toBe(false);
  });

  test('Z-03 · El administrador puede eliminar el producto de cualquier vendedor', async () => {
    const id = await crearProducto(duena.id);
    const tokenAdmin = await login(CUENTAS.admin, UA);

    esperarEstado(await eliminar(id, tokenAdmin), 200);
    expect(await existe(id)).toBe(false);
  });

  test('Z-04 · Un producto inexistente responde 404, no un error interno', async () => {
    esperarEstado(await eliminar(2_000_000_000, duena.token), 404);
  });
});
