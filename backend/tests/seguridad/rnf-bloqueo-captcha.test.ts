/**
 * Endurecimiento del login (rama de Pablo): bloqueo de cuenta por intentos fallidos
 * y CAPTCHA de Cloudflare Turnstile en el registro y el inicio de sesión.
 *
 * Cloudflare no se contacta: `axios.post` se sustituye por un doble que solo acepta
 * el token `token-valido`, igual que haría siteverify con un token resuelto.
 */
import bcrypt from 'bcrypt';
import axios from 'axios';
import type { Response } from 'supertest';

// Debe definirse antes de cargar la aplicación: config/env.ts lee el entorno una sola vez.
process.env.TURNSTILE_SECRET = 'secreto-turnstile-solo-para-pruebas';

jest.mock('axios', () => ({
  __esModule: true,
  default: {
    post: jest.fn(async (_url: string, params: URLSearchParams) => ({
      data: { success: params.get('response') === 'token-valido' },
    })),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { api, bd, CLAVE_VALIDA, unico, esperarEstado, cerrarConexiones } = require('../helpers') as typeof import('../helpers');

const UA = (caso: string) => `motocare-test/${caso}`;
const TOKEN_OK = 'token-valido';

/** Crea un comprador activo con CLAVE_VALIDA y devuelve su correo. */
async function crearUsuario(caso: string) {
  const correo = `${caso.toLowerCase()}.${unico()}@prueba.com`;
  await bd.query(
    `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
     VALUES ('Usuario', 'Prueba', $1, $2, 'Comprador', 'Activo')`,
    [correo, await bcrypt.hash(CLAVE_VALIDA, 4)],
  );
  return correo;
}

/** Login con el token de CAPTCHA indicado; `null` lo omite del cuerpo. */
const intentar = (caso: string, correo: string, password: string, turnstileToken: string | null = TOKEN_OK) =>
  api().post('/api/auth/login').set('User-Agent', UA(caso))
    .send(turnstileToken === null ? { correo, password } : { correo, password, turnstileToken });

async function registros(caso: string) {
  const r = await bd.query('SELECT accion, resultado, detalle FROM "Auditoria" WHERE user_agent = $1 ORDER BY id', [UA(caso)]);
  return r.rows as { accion: string; resultado: string; detalle: string | null }[];
}

const respuesta = (res: Response) => ({ estado: res.status, cuerpo: res.body });

afterAll(cerrarConexiones);

describe('Bloqueo de cuenta por intentos fallidos', () => {
  test('B-01 · Tras 5 contraseñas erróneas la cuenta se bloquea, aunque luego llegue la correcta', async () => {
    const correo = await crearUsuario('B-01');
    for (let i = 0; i < 5; i++) esperarEstado(await intentar('B-01', correo, 'Incorrecta#1234'), 401);

    esperarEstado(await intentar('B-01', correo, CLAVE_VALIDA), 401);

    const bloqueo = await bd.query('SELECT bloqueado_hasta FROM "Usuario" WHERE correo = $1', [correo]);
    expect(bloqueo.rows[0].bloqueado_hasta).not.toBeNull();
    expect(await registros('B-01')).toEqual(expect.arrayContaining([
      expect.objectContaining({ accion: 'CUENTA_BLOQUEADA', resultado: 'EXITO' }),
      expect.objectContaining({ accion: 'LOGIN', resultado: 'FALLO', detalle: expect.stringContaining('cuenta bloqueada') }),
    ]));
  });

  test('B-02 · Cuenta bloqueada, contraseña errónea y correo inexistente responden exactamente igual', async () => {
    const bloqueada = await crearUsuario('B-02');
    for (let i = 0; i < 5; i++) await intentar('B-02', bloqueada, 'Incorrecta#1234');
    const activa = await crearUsuario('B-02');

    const deBloqueada = respuesta(await intentar('B-02', bloqueada, CLAVE_VALIDA));
    const deErronea = respuesta(await intentar('B-02', activa, 'Incorrecta#1234'));
    const deInexistente = respuesta(await intentar('B-02', `nadie.${unico()}@prueba.com`, CLAVE_VALIDA));

    expect(deBloqueada).toEqual(deErronea);
    expect(deInexistente).toEqual(deErronea);
  });

  test('B-03 · Un inicio de sesión correcto reinicia el contador de fallos', async () => {
    const correo = await crearUsuario('B-03');
    for (let i = 0; i < 4; i++) await intentar('B-03', correo, 'Incorrecta#1234');
    esperarEstado(await intentar('B-03', correo, CLAVE_VALIDA), 200);
    for (let i = 0; i < 4; i++) await intentar('B-03', correo, 'Incorrecta#1234');

    esperarEstado(await intentar('B-03', correo, CLAVE_VALIDA), 200);
  });
});

describe('Bloqueo de cuenta: intentos simultáneos', () => {
  test('B-04 · 5 contraseñas erróneas enviadas a la vez también bloquean la cuenta', async () => {
    // Si el contador se lee y se escribe en pasos separados, todos los intentos leen 0,
    // escriben 1 y el atacante obtiene intentos ilimitados disparándolos en paralelo.
    const correo = await crearUsuario('B-04');
    await Promise.all(Array.from({ length: 5 }, () => intentar('B-04', correo, 'Incorrecta#1234')));

    const r = await bd.query(
      'SELECT bloqueado_hasta > CURRENT_TIMESTAMP AS bloqueada FROM "Usuario" WHERE correo = $1', [correo],
    );
    expect(r.rows[0].bloqueada).toBe(true);
    esperarEstado(await intentar('B-04', correo, CLAVE_VALIDA), 401);
  });
});

describe('CAPTCHA (Cloudflare Turnstile)', () => {
  const siteverify = axios.post as unknown as jest.Mock;

  test('C-01 · Un login sin token se rechaza con 400 antes de revisar la contraseña', async () => {
    const correo = await crearUsuario('C-01');
    const res = await intentar('C-01', correo, 'Incorrecta#1234', null);

    esperarEstado(res, 400);
    const intentos = await bd.query('SELECT intentos_fallidos FROM "Usuario" WHERE correo = $1', [correo]);
    expect(intentos.rows[0].intentos_fallidos).toBe(0);
    expect(await registros('C-01')).toEqual([
      expect.objectContaining({ accion: 'LOGIN', resultado: 'FALLO', detalle: expect.stringContaining('anti-bot') }),
    ]);
  });

  test('C-02 · Un token que Cloudflare no valida se rechaza con 400', async () => {
    const correo = await crearUsuario('C-02');
    esperarEstado(await intentar('C-02', correo, CLAVE_VALIDA, 'token-falsificado'), 400);
  });

  test('C-03 · Con un token válido el login continúa, y la clave secreta viaja solo a Cloudflare', async () => {
    const correo = await crearUsuario('C-03');
    siteverify.mockClear();

    esperarEstado(await intentar('C-03', correo, CLAVE_VALIDA), 200);

    expect(siteverify).toHaveBeenCalledTimes(1);
    const [url, params] = siteverify.mock.calls[0] as [string, URLSearchParams];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(params.get('secret')).toBe(process.env.TURNSTILE_SECRET);
    expect(params.get('response')).toBe(TOKEN_OK);
  });

  test('C-05 · La recuperación de contraseña también exige el CAPTCHA', async () => {
    const correo = await crearUsuario('C-05');
    const recuperar = (cuerpo: object) =>
      api().post('/api/auth/forgot-password').set('User-Agent', UA('C-05')).send({ correo, ...cuerpo });

    esperarEstado(await recuperar({}), 400);
    esperarEstado(await recuperar({ turnstileToken: 'token-falsificado' }), 400);
    esperarEstado(await recuperar({ turnstileToken: TOKEN_OK }), 200);
  });

  test('C-04 · El registro también exige el CAPTCHA', async () => {
    const datos = { nombres: 'Ana', apellidos: 'Prueba', password: CLAVE_VALIDA, rol: 'Comprador' };
    const sinToken = await api().post('/api/auth/register').set('User-Agent', UA('C-04'))
      .send({ ...datos, correo: `c04.${unico()}@prueba.com` });
    const conToken = await api().post('/api/auth/register').set('User-Agent', UA('C-04'))
      .send({ ...datos, correo: `c04.${unico()}@prueba.com`, turnstileToken: TOKEN_OK });

    esperarEstado(sinToken, 400);
    esperarEstado(conToken, 201);
  });
});
