/**
 * RNF-07 · Pruebas de regresión: los usos legítimos siguen funcionando.
 *
 * La validación estricta no debe bloquear a los usuarios normales. Estas pruebas
 * reproducen lo que envía el frontend en cada formulario y deben pasar tanto
 * antes como después del cambio.
 */
import {
  api, bd, CUENTAS, CLAVE_VALIDA, DIRECCION, login, idUsuario, unico, esperarEstado, cerrarConexiones,
} from '../helpers';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let tokenComprador: string;
let tokenVendedor: string;
let tokenAdmin: string;

beforeAll(async () => {
  [tokenComprador, tokenVendedor, tokenAdmin] = await Promise.all([
    login(CUENTAS.comprador), login(CUENTAS.vendedor), login(CUENTAS.admin),
  ]);
});

afterAll(cerrarConexiones);

describe('RNF-07 · Regresión de flujos legítimos', () => {
  test('R-01 · Registro con tildes, ñ y apóstrofo, y login con ese correo', async () => {
    const correo = `jose.nunez.${unico()}@motocare.com`;
    const registro = await api().post('/api/auth/register').send({
      nombres: 'José María', apellidos: "Núñez O'Brien", correo, password: CLAVE_VALIDA, rol: 'Comprador',
    });
    esperarEstado(registro, 201);

    const entrada = await api().post('/api/auth/login').send({ correo, password: CLAVE_VALIDA });
    esperarEstado(entrada, 200);
  });

  test('R-02 · Un vendedor crea un producto con imagen y motos compatibles (FormData)', async () => {
    const [categoria, motos] = await Promise.all([
      bd.query('SELECT id_categoria FROM "Categoria" ORDER BY id_categoria LIMIT 1'),
      bd.query('SELECT id_catalogo_moto FROM "CatalogoMoto" ORDER BY id_catalogo_moto LIMIT 2'),
    ]);
    const res = await api()
      .post('/api/productos')
      .set('Authorization', `Bearer ${tokenVendedor}`)
      .field('nombre', `Kit de arrastre ${unico()}`)
      .field('precio', '125000.50')
      .field('stock', '7')
      .field('id_categoria', String(categoria.rows[0].id_categoria))
      .field('motosCompatibles', JSON.stringify(motos.rows.map((m) => m.id_catalogo_moto)))
      .attach('imagen', PNG_1X1, { filename: 'kit.png', contentType: 'image/png' });
    esperarEstado(res, 201);
  });

  test('R-03 · Un comprador agrega una moto a su garaje y la elimina', async () => {
    const moto = await bd.query('SELECT id_catalogo_moto FROM "CatalogoMoto" ORDER BY id_catalogo_moto DESC LIMIT 1');
    const creada = await api()
      .post('/api/motos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ id_catalogo_moto: moto.rows[0].id_catalogo_moto, kilometraje_actual: '12500' });
    esperarEstado(creada, 201);

    const id = creada.body.data?.id_moto_usuario ?? creada.body.id_moto_usuario
      ?? (await bd.query('SELECT max(id_moto_usuario) AS id FROM "MotoUsuario"')).rows[0].id;
    const borrada = await api().delete(`/api/motos/${id}`).set('Authorization', `Bearer ${tokenComprador}`);
    esperarEstado(borrada, 200);
  });

  test('R-04 · Un comprador reseña un producto que compró, con comentario', async () => {
    const producto = await bd.query(
      `SELECT id_producto, precio FROM "Producto" WHERE estado_moderacion = 'Aprobado'
       ORDER BY id_producto DESC LIMIT 1`,
    );
    const { id_producto, precio } = producto.rows[0];
    const pedido = await bd.query(
      `INSERT INTO "Pedido" (id_comprador, estado, direccion_envio, total_pago)
       VALUES ($1, 'Entregado', $2, $3) RETURNING id_pedido`,
      [await idUsuario(CUENTAS.comprador.correo), DIRECCION, precio],
    );
    await bd.query(
      'INSERT INTO "DetallePedido" (id_pedido, id_producto, cantidad, precio_unitario) VALUES ($1, $2, 1, $3)',
      [pedido.rows[0].id_pedido, id_producto, precio],
    );

    const res = await api()
      .post(`/api/productos/${id_producto}/resenas`)
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ calificacion: 5, comentario: 'Llegó rápido y ajustó perfecto a mi moto.\n¡Recomendado!' });
    esperarEstado(res, 201);
  });

  test('R-05 · Un administrador activa la cuenta de un vendedor', async () => {
    const correo = `vendedor.${unico()}@motocare.com`;
    await api().post('/api/auth/register').send({
      nombres: 'Andrés', apellidos: 'Gómez', correo, password: CLAVE_VALIDA, rol: 'Vendedor',
    });
    const res = await api()
      .patch(`/api/admin/usuarios/${await idUsuario(correo)}/estado`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ estado: 'Activo' });
    esperarEstado(res, 200);
  });

  test('R-06 · Una compra como la del carrito original (con precio_unitario) sigue funcionando y descuenta el stock', async () => {
    const producto = await bd.query(
      `SELECT id_producto, stock, precio::float AS precio FROM "Producto" WHERE estado_moderacion = 'Aprobado' AND stock >= 5
       ORDER BY id_producto DESC LIMIT 1`,
    );
    const { id_producto, stock, precio } = producto.rows[0];
    const res = await api()
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ direccion_envio: DIRECCION, detalles: [{ id_producto, cantidad: 2, precio_unitario: precio }] });
    esperarEstado(res, 201);

    const despues = await bd.query('SELECT stock FROM "Producto" WHERE id_producto = $1', [id_producto]);
    expect(despues.rows[0].stock).toBe(stock - 2);
  });
});
