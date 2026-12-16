/**
 * RNF-07 · Sanitización de datos de entrada e integridad de precios.
 *
 * Cada prueba describe el comportamiento esperado DESPUÉS de implementar el RNF.
 * Sobre el código original (tag `linea-base`) fallan, y el mensaje de Jest muestra
 * lo que el sistema responde hoy: esa salida es la evidencia del "antes".
 */
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import {
  api, bd, CUENTAS, CLAVE_VALIDA, DIRECCION, login, idUsuario, unico, esperarEstado, cerrarConexiones,
} from '../helpers';

// El correo nunca sale a internet, aunque haya una clave de SendGrid en el entorno.
jest.mock('@sendgrid/mail', () => ({
  __esModule: true,
  default: { setApiKey: jest.fn(), send: jest.fn().mockResolvedValue([{ statusCode: 202 }]) },
}));

// PNG válido de 1x1 píxel.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let tokenComprador: string;
let tokenVendedor: string;
let tokenAdmin: string;
let productoAprobado: { id_producto: number; precio: number };
let productoPendiente: { id_producto: number; precio: number };
let productoComprado: number;
let idCategoria: number;

beforeAll(async () => {
  [tokenComprador, tokenVendedor, tokenAdmin] = await Promise.all([
    login(CUENTAS.comprador), login(CUENTAS.vendedor), login(CUENTAS.admin),
  ]);

  const aprobado = await bd.query(
    `SELECT id_producto, precio::float AS precio FROM "Producto"
     WHERE estado_moderacion = 'Aprobado' AND stock >= 20 ORDER BY id_producto LIMIT 1`,
  );
  productoAprobado = aprobado.rows[0];

  const pendiente = await bd.query(
    `SELECT id_producto, precio::float AS precio FROM "Producto"
     WHERE estado_moderacion = 'Pendiente' AND stock >= 1 ORDER BY id_producto LIMIT 1`,
  );
  productoPendiente = pendiente.rows[0];

  idCategoria = (await bd.query('SELECT id_categoria FROM "Categoria" ORDER BY id_categoria LIMIT 1')).rows[0].id_categoria;

  // Compra previa de la compradora, necesaria para poder reseñar (V-06).
  const idMaria = await idUsuario(CUENTAS.comprador.correo);
  const pedido = await bd.query(
    `INSERT INTO "Pedido" (id_comprador, estado, direccion_envio, total_pago)
     VALUES ($1, 'Entregado', $2, $3) RETURNING id_pedido`,
    [idMaria, DIRECCION, productoAprobado.precio],
  );
  await bd.query(
    `INSERT INTO "DetallePedido" (id_pedido, id_producto, cantidad, precio_unitario) VALUES ($1, $2, 1, $3)`,
    [pedido.rows[0].id_pedido, productoAprobado.id_producto, productoAprobado.precio],
  );
  productoComprado = productoAprobado.id_producto;
});

afterAll(cerrarConexiones);

describe('RNF-07 · Integridad de precios', () => {
  test('V-01 · Un precio_unitario manipulado se ignora: se cobra el precio de la BD', async () => {
    // El campo se sigue aceptando por compatibilidad con clientes antiguos, pero no se usa.
    const res = await api()
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ direccion_envio: DIRECCION, detalles: [{ id_producto: productoAprobado.id_producto, cantidad: 1, precio_unitario: 1 }] });

    esperarEstado(res, 201);
    expect({ total_cobrado: Number(res.body.pedido.total_pago) }).toEqual({ total_cobrado: productoAprobado.precio });
  });

  test('V-02 · Un pedido sin precio se cobra con el precio guardado en la BD', async () => {
    const res = await api()
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ direccion_envio: DIRECCION, detalles: [{ id_producto: productoAprobado.id_producto, cantidad: 2 }] });

    esperarEstado(res, 201);
    expect(Number(res.body.pedido.total_pago)).toBe(productoAprobado.precio * 2);
  });

  test('V-03 · No se puede comprar un producto que no ha sido aprobado', async () => {
    const res = await api()
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ direccion_envio: DIRECCION, detalles: [{ id_producto: productoPendiente.id_producto, cantidad: 1, precio_unitario: productoPendiente.precio }] });

    esperarEstado(res, 409);
  });
});

describe('RNF-07 · Validación de tipos y formatos', () => {
  test.each([
    ['texto', 'abc'],
    ['decimal', 1.5],
  ])('V-04 · Cantidad no entera (%s) se rechaza con 400', async (_tipo, cantidad) => {
    const res = await api()
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ direccion_envio: DIRECCION, detalles: [{ id_producto: productoAprobado.id_producto, cantidad, precio_unitario: productoAprobado.precio }] });

    esperarEstado(res, 400);
  });

  test.each([
    ['GET', '/api/pedidos/abc', 'comprador', undefined],
    ['DELETE', '/api/motos/abc', 'comprador', undefined],
    ['PATCH', '/api/admin/usuarios/abc/estado', 'admin', { estado: 'Activo' }],
  ])('V-05 · Identificador no numérico en %s %s se rechaza con 400', async (metodo, ruta, rol, cuerpo) => {
    const token = rol === 'admin' ? tokenAdmin : tokenComprador;
    const peticion = metodo === 'GET' ? api().get(ruta) : metodo === 'DELETE' ? api().delete(ruta) : api().patch(ruta);
    const res = await peticion.set('Authorization', `Bearer ${token}`).send(cuerpo);

    esperarEstado(res, 400);
  });

  test('V-06 · Una reseña con calificación decimal se rechaza con 400', async () => {
    const res = await api()
      .post(`/api/productos/${productoComprado}/resenas`)
      .set('Authorization', `Bearer ${tokenComprador}`)
      .send({ calificacion: 4.5, comentario: 'Buen producto' });

    esperarEstado(res, 400);
  });

  test('V-07 · El correo se normaliza: Maria@motocare.com no crea una cuenta duplicada', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ nombres: 'Maria', apellidos: 'Duplicada', correo: 'Maria@MotoCare.com', password: CLAVE_VALIDA, rol: 'Comprador' });

    esperarEstado(res, 409);
  });

  test.each([
    ['10.000 caracteres', 'a'.repeat(10000)],
    ['etiquetas HTML', '<img src=x onerror=alert(1)>'],
  ])('V-08 · Un nombre con %s se rechaza con 400', async (_caso, nombres) => {
    const res = await api()
      .post('/api/auth/register')
      .send({ nombres, apellidos: 'Prueba', correo: `v08.${unico()}@prueba.com`, password: CLAVE_VALIDA, rol: 'Comprador' });

    esperarEstado(res, 400);
  });
});

/** Espera (hasta 10 s) el correo simulado dirigido a `correo` y devuelve su HTML. */
async function correoGuardadoPara(correo: string): Promise<string> {
  const carpeta = path.resolve(__dirname, '../../.mail-outbox');
  const marca = `Para: ${correo} |`;
  for (let intento = 0; intento < 100; intento++) {
    const archivos = fs.existsSync(carpeta) ? fs.readdirSync(carpeta) : [];
    for (const archivo of archivos) {
      const contenido = fs.readFileSync(path.join(carpeta, archivo), 'utf8');
      if (contenido.includes(marca)) return contenido;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No se generó el correo de recuperación para ${correo}`);
}

describe('RNF-07 · Codificación de salida', () => {
  test('V-09 · El nombre del usuario se escapa en el HTML del correo de recuperación', async () => {
    // Usuario guardado antes de existir la validación, con HTML en el nombre.
    const correo = `v09.${unico()}@prueba.com`;
    await bd.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
       VALUES ($1, 'Prueba', $2, $3, 'Comprador', 'Activo')`,
      ['<a href="https://evil.example">Haz clic aquí</a>', correo, await bcrypt.hash(CLAVE_VALIDA, 4)],
    );

    await api().post('/api/auth/forgot-password').send({ correo });

    // Sin SendGrid, el correo se guarda en backend/.mail-outbox. La respuesta sale antes
    // de escribirlo (RNF-06), así que se espera a que aparezca el archivo de este destinatario.
    const html = await correoGuardadoPara(correo);
    expect(html).not.toContain('<a href="https://evil.example">');
    expect(html).toContain('&lt;a href=');
  });
});

describe('RNF-07 · Archivos subidos', () => {
  const subir = (contenido: Buffer, nombre: string, tipo: string) =>
    api()
      .post('/api/productos')
      .set('Authorization', `Bearer ${tokenVendedor}`)
      .field('nombre', `Producto de prueba ${unico()}`)
      .field('precio', '25000')
      .field('stock', '5')
      .field('id_categoria', String(idCategoria))
      .attach('imagen', contenido, { filename: nombre, contentType: tipo });

  test('V-10 · Un archivo HTML que dice ser image/png se rechaza con 400', async () => {
    const res = await subir(Buffer.from('<html><script>alert(1)</script></html>'), 'foto.png', 'image/png');

    esperarEstado(res, 400);
  });

  test('V-10 (control) · Una imagen PNG real se sigue aceptando', async () => {
    const res = await subir(PNG_1X1, 'foto.png', 'image/png');

    esperarEstado(res, 201);
  });
});

describe('RNF-07 · Límite de 72 bytes de bcrypt', () => {
  const clave80 = 'A1#b' + 'x'.repeat(76);

  test('V-11 · El registro rechaza contraseñas de más de 72 bytes', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ nombres: 'Larga', apellidos: 'Clave', correo: `v11.${unico()}@prueba.com`, password: clave80, rol: 'Comprador' });

    esperarEstado(res, 400);
  });

  test('V-11 (b) · Una contraseña distinta después del byte 72 no permite entrar', async () => {
    // Cuenta creada antes de la validación con una contraseña de 80 caracteres.
    const correo = `v11b.${unico()}@prueba.com`;
    await bd.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
       VALUES ('Larga', 'Clave', $1, $2, 'Comprador', 'Activo')`,
      [correo, await bcrypt.hash(clave80, 4)],
    );

    // Mismos primeros 72 caracteres, final distinto.
    const res = await api().post('/api/auth/login').send({ correo, password: clave80.slice(0, 72) + 'FINAL-DISTINTO' });

    expect(res.status).not.toBe(200);
  });
});
