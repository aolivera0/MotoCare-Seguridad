/**
 * RNF-10 · Logs de auditoría con integridad (cadena HMAC-SHA256).
 *
 * Las pruebas fijan el contrato descrito en tests/README.md. Sobre el código original
 * (tag `linea-base`) fallan porque no existe ningún registro de auditoría.
 */
import crypto from 'crypto';
import { generarTokenAleatorio, sha256Hex } from '../../src/utils/crypto';
import {
  api, bd, CUENTAS, login, idUsuario, unico, esperarEstado, cerrarConexiones,
} from '../helpers';

const UA = (caso: string) => `motocare-test/${caso}`;

let tokenAdmin: string;
let tokenComprador: string;
let idAdmin: number;
let idMaria: number;

/** Registros de auditoría generados por las peticiones de un caso (se filtran por user-agent). */
async function registros(caso: string) {
  const r = await bd.query('SELECT * FROM "Auditoria" WHERE user_agent = $1 ORDER BY id', [UA(caso)]);
  return r.rows;
}

/** Llama a la verificación de la cadena HMAC expuesta al administrador. */
async function verificar() {
  const res = await api().get('/api/admin/auditoria/verificar').set('Authorization', `Bearer ${tokenAdmin}`);
  esperarEstado(res, 200);
  return res.body.data as { integra: boolean; total: number; primerRegistroInvalido: number | null };
}

/**
 * Simula a un superusuario de la BD que desactiva el trigger de solo inserción para
 * manipular el log. El trigger no lo detiene; lo que debe delatarlo es el HMAC.
 */
async function comoSuperusuario<T>(accion: () => Promise<T>) {
  await bd.query('ALTER TABLE "Auditoria" DISABLE TRIGGER USER');
  try {
    return await accion();
  } finally {
    await bd.query('ALTER TABLE "Auditoria" ENABLE TRIGGER USER');
  }
}

/** Serialización canónica de un registro, idéntica a la que usa la aplicación (ver README). */
const canonico = (r: any) =>
  JSON.stringify([r.id, r.fecha, r.id_usuario, r.correo, r.accion, r.recurso, r.id_recurso, r.resultado, r.ip, r.user_agent, r.detalle]);

beforeAll(async () => {
  [tokenAdmin, tokenComprador] = await Promise.all([login(CUENTAS.admin), login(CUENTAS.comprador)]);
  [idAdmin, idMaria] = await Promise.all([idUsuario(CUENTAS.admin.correo), idUsuario(CUENTAS.comprador.correo)]);
});

afterAll(cerrarConexiones);

describe('RNF-10 · Registro de eventos de seguridad', () => {
  test('A-01 · Los inicios de sesión fallidos y exitosos quedan registrados', async () => {
    for (let i = 0; i < 3; i++) {
      const fallo = await api().post('/api/auth/login').set('User-Agent', UA('A-01'))
        .send({ correo: CUENTAS.comprador.correo, password: 'ClaveIncorrecta-A01' });
      expect(fallo.status).toBe(401);
    }
    await login(CUENTAS.comprador, UA('A-01'));

    const filas = (await registros('A-01')).filter((r) => r.accion === 'LOGIN');
    expect(filas).toHaveLength(4);
    expect(filas.slice(0, 3)).toEqual(
      Array(3).fill(expect.objectContaining({ resultado: 'FALLO', correo: CUENTAS.comprador.correo, ip: expect.any(String) })),
    );
    expect(filas[3]).toMatchObject({ resultado: 'EXITO', id_usuario: idMaria });
  });

  test('A-02 · Las acciones administrativas quedan registradas con su autor', async () => {
    // Datos propios del caso, para no alterar los del seed.
    const usuario = await bd.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
       VALUES ('Usuario', 'A02', $1, 'x', 'Comprador', 'Activo') RETURNING id_usuario`,
      [`a02.${unico()}@prueba.com`],
    );
    const crearProducto = () => bd.query(
      `INSERT INTO "Producto" (id_vendedor, id_categoria, nombre, precio, stock, estado_moderacion)
       VALUES ($1, (SELECT min(id_categoria) FROM "Categoria"), $2, 10000, 5, 'Pendiente') RETURNING id_producto`,
      [idAdmin, `Producto A02 ${unico()}`],
    );
    const [aprobar, eliminar] = [(await crearProducto()).rows[0].id_producto, (await crearProducto()).rows[0].id_producto];
    const idObjetivo = usuario.rows[0].id_usuario;

    const conAdmin = (peticion: any) => peticion.set('Authorization', `Bearer ${tokenAdmin}`).set('User-Agent', UA('A-02'));
    expect((await conAdmin(api().patch(`/api/admin/usuarios/${idObjetivo}/estado`)).send({ estado: 'Suspendido' })).status).toBe(200);
    expect((await conAdmin(api().patch(`/api/productos/${aprobar}/aprobar`))).status).toBe(200);
    expect((await conAdmin(api().delete(`/api/productos/${eliminar}`))).status).toBe(200);

    expect(await registros('A-02')).toEqual(expect.arrayContaining([
      expect.objectContaining({ accion: 'CAMBIO_ESTADO_USUARIO', resultado: 'EXITO', id_usuario: idAdmin, id_recurso: String(idObjetivo) }),
      expect.objectContaining({ accion: 'PRODUCTO_APROBADO', resultado: 'EXITO', id_usuario: idAdmin, id_recurso: String(aprobar) }),
      expect.objectContaining({ accion: 'PRODUCTO_ELIMINADO', resultado: 'EXITO', id_usuario: idAdmin, id_recurso: String(eliminar) }),
    ]));
  });

  test('A-03 · Los accesos denegados y los tokens inválidos quedan registrados', async () => {
    const prohibido = await api().get('/api/admin/usuarios')
      .set('Authorization', `Bearer ${tokenComprador}`).set('User-Agent', UA('A-03'));
    expect(prohibido.status).toBe(403);
    const falso = await api().get('/api/auth/me')
      .set('Authorization', 'Bearer token.falso.firma').set('User-Agent', UA('A-03'));
    expect(falso.status).toBe(401);

    expect(await registros('A-03')).toEqual(expect.arrayContaining([
      expect.objectContaining({ accion: 'ACCESO_DENEGADO', resultado: 'DENEGADO', id_usuario: idMaria }),
      expect.objectContaining({ accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO' }),
    ]));
  });

  test('A-04 · Una entrada rechazada por validación queda registrada sin sus valores', async () => {
    const res = await api().post('/api/pedidos')
      .set('Authorization', `Bearer ${tokenComprador}`).set('User-Agent', UA('A-04'))
      .send({ direccion_envio: 'Calle Secreta 123, Bogotá', detalles: [{ id_producto: 1, cantidad: 'abc', precio_unitario: 54000 }] });
    expect(res.status).toBe(400);

    const filas = await registros('A-04');
    const validacion = filas.find((r) => r.accion === 'VALIDACION_FALLIDA');
    expect(validacion).toMatchObject({ resultado: 'FALLO', id_usuario: idMaria });
    expect(validacion.detalle).toContain('cantidad');
    expect(validacion.detalle).not.toContain('Calle Secreta');
  });

  test('A-12 · El cambio de contraseña y el cambio de imagen de un producto quedan registrados', async () => {
    // Agregada después de la línea base, para cubrir dos acciones del contrato que A-01 a A-04 no ejercitan.
    const correo = `a12.${unico()}@prueba.com`;
    const usuario = await bd.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
       VALUES ('Usuario', 'A12', $1, 'x', 'Comprador', 'Activo') RETURNING id_usuario`,
      [correo],
    );
    const idA12 = usuario.rows[0].id_usuario;
    // Enlace de recuperación vigente, como lo crea /forgot-password: en la BD solo queda el SHA-256 del token.
    const tokenReset = generarTokenAleatorio(32);
    await bd.query(
      `INSERT INTO "TokenRecuperacion" (id_usuario, token_hash, expira_en)
       VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '15 minutes')`,
      [idA12, sha256Hex(tokenReset)],
    );
    const cambio = await api().post('/api/auth/reset-password').set('User-Agent', UA('A-12'))
      .send({ token: tokenReset, password: 'NuevaClave#2026' });
    esperarEstado(cambio, 200);

    const tokenVendedor = await login(CUENTAS.vendedor);
    const producto = await bd.query(
      `INSERT INTO "Producto" (id_vendedor, id_categoria, nombre, precio, stock, estado_moderacion)
       VALUES ($1, (SELECT min(id_categoria) FROM "Categoria"), $2, 10000, 5, 'Pendiente') RETURNING id_producto`,
      [await idUsuario(CUENTAS.vendedor.correo), `Producto A12 ${unico()}`],
    );
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64',
    );
    const imagen = await api().patch(`/api/productos/${producto.rows[0].id_producto}/imagen`)
      .set('Authorization', `Bearer ${tokenVendedor}`).set('User-Agent', UA('A-12'))
      .attach('imagen', png, { filename: 'foto.png', contentType: 'image/png' });
    esperarEstado(imagen, 200);

    expect(await registros('A-12')).toEqual(expect.arrayContaining([
      expect.objectContaining({ accion: 'CAMBIO_PASSWORD', resultado: 'EXITO', id_usuario: idA12, id_recurso: String(idA12) }),
      expect.objectContaining({ accion: 'PRODUCTO_IMAGEN', resultado: 'EXITO', id_recurso: String(producto.rows[0].id_producto) }),
    ]));
  });

  test('A-05 · El log no guarda contraseñas ni tokens', async () => {
    const todo = JSON.stringify((await bd.query('SELECT * FROM "Auditoria"')).rows);

    expect(todo.length).toBeGreaterThan(2);
    for (const secreto of ['ClaveIncorrecta-A01', CUENTAS.comprador.password, 'eyJ', 'token=']) {
      expect(todo).not.toContain(secreto);
    }
  });
});

describe('RNF-10 · Integridad del log (cadena HMAC)', () => {
  test('A-06 · La cadena de registros se verifica como íntegra', async () => {
    const resultado = await verificar();

    expect(resultado).toMatchObject({ integra: true, primerRegistroInvalido: null });
    expect(resultado.total).toBeGreaterThan(0);
  });

  test('A-07 · Cambiar un registro (FALLO → EXITO) se detecta', async () => {
    const [objetivo] = (await registros('A-01')).filter((r) => r.resultado === 'FALLO');
    await comoSuperusuario(() => bd.query(`UPDATE "Auditoria" SET resultado = 'EXITO' WHERE id = $1`, [objetivo.id]));
    try {
      expect(await verificar()).toMatchObject({ integra: false, primerRegistroInvalido: objetivo.id });
    } finally {
      await comoSuperusuario(() => bd.query(`UPDATE "Auditoria" SET resultado = 'FALLO' WHERE id = $1`, [objetivo.id]));
    }
  });

  test('A-08 · Borrar un registro intermedio se detecta en el registro siguiente', async () => {
    const objetivo = (await registros('A-01')).filter((r) => r.resultado === 'FALLO')[1];
    const siguiente = (await bd.query('SELECT min(id) AS id FROM "Auditoria" WHERE id > $1', [objetivo.id])).rows[0].id;
    await comoSuperusuario(() => bd.query('DELETE FROM "Auditoria" WHERE id = $1', [objetivo.id]));
    try {
      expect(await verificar()).toMatchObject({ integra: false, primerRegistroInvalido: siguiente });
    } finally {
      const columnas = Object.keys(objetivo);
      await bd.query(
        `INSERT INTO "Auditoria" (${columnas.map((c) => `"${c}"`).join(', ')})
         VALUES (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`,
        columnas.map((c) => objetivo[c]),
      );
    }
  });

  test('A-09 · Recalcular el hash sin la clave HMAC no sirve para ocultar un cambio', async () => {
    const objetivo = (await registros('A-01')).filter((r) => r.resultado === 'FALLO')[2];
    const alterado = { ...objetivo, resultado: 'EXITO' };
    // El atacante conoce el formato pero no AUDIT_HMAC_KEY: solo puede usar SHA-256 sin clave.
    const hashFalso = crypto.createHash('sha256').update(objetivo.hmac_prev + canonico(alterado)).digest('hex');
    await comoSuperusuario(() => bd.query(
      `UPDATE "Auditoria" SET resultado = 'EXITO', hmac = $2 WHERE id = $1`, [objetivo.id, hashFalso],
    ));
    try {
      expect(await verificar()).toMatchObject({ integra: false, primerRegistroInvalido: objetivo.id });
    } finally {
      await comoSuperusuario(() => bd.query(
        `UPDATE "Auditoria" SET resultado = 'FALLO', hmac = $2 WHERE id = $1`, [objetivo.id, objetivo.hmac],
      ));
    }
  });

  test.each([
    ['UPDATE', `UPDATE "Auditoria" SET resultado = 'EXITO' WHERE id = (SELECT min(id) FROM "Auditoria")`],
    ['DELETE', 'DELETE FROM "Auditoria" WHERE id = (SELECT min(id) FROM "Auditoria")'],
    ['TRUNCATE', 'TRUNCATE "Auditoria"'],
  ])('A-10 · %s sobre el log es rechazado (solo inserción)', async (_op, sql) => {
    await expect(bd.query(sql)).rejects.toThrow(/solo inserci/i);
  });

  test('A-11 · 50 inicios de sesión simultáneos no rompen la cadena', async () => {
    await Promise.all(Array.from({ length: 50 }, () => login(CUENTAS.comprador, UA('A-11'))));

    expect((await registros('A-11')).filter((r) => r.accion === 'LOGIN')).toHaveLength(50);
    expect(await verificar()).toMatchObject({ integra: true });
  });
});

describe('RNF-10 · Monitor de seguridad del administrador', () => {
  const eventos = (consulta: string, token = tokenAdmin) =>
    api().get(`/api/admin/auditoria${consulta}`).set('Authorization', `Bearer ${token}`).set('User-Agent', UA('M'));

  test('M-01 · Devuelve los eventos más recientes, en orden y sin user-agent ni HMAC completo', async () => {
    await api().post('/api/auth/login').set('User-Agent', UA('M-01'))
      .send({ correo: CUENTAS.comprador.correo, password: 'ClaveIncorrecta-M01' });

    const res = await eventos('?limite=5');

    esperarEstado(res, 200);
    const lista = res.body.data as { id: number; accion: string; hmac: string; detalle: unknown }[];
    expect(lista).toHaveLength(5);
    expect(lista.map((e) => e.id)).toEqual([...lista.map((e) => e.id)].sort((a, b) => a - b));
    expect(lista).toContainEqual(expect.objectContaining({ accion: 'LOGIN', resultado: 'FALLO', detalle: { motivo: 'contraseña incorrecta' } }));
    for (const e of lista) {
      expect(e).not.toHaveProperty('user_agent');
      expect(e.hmac).toHaveLength(16);
    }
  });

  test('M-02 · Con ?desde=<id> devuelve solo lo ocurrido después', async () => {
    const antes = (await eventos('?limite=1')).body.data[0].id as number;
    await api().post('/api/auth/login').set('User-Agent', UA('M-02'))
      .send({ correo: CUENTAS.comprador.correo, password: 'ClaveIncorrecta-M02' });

    const res = await eventos(`?desde=${antes}`);

    esperarEstado(res, 200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.every((e: { id: number }) => e.id > antes)).toBe(true);
  });

  test('M-03 · Un comprador no puede leer la auditoría', async () => {
    esperarEstado(await eventos('', tokenComprador), 403);
  });

  test.each(['?desde=abc', '?limite=5000', '?otro=1'])('M-04 · Rechaza la consulta %s con 400', async (consulta) => {
    esperarEstado(await eventos(consulta), 400);
  });
});
