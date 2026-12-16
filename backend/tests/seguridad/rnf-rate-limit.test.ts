/**
 * Rate limiting por IP (rama de Pablo). Se prueba con los límites reales por defecto
 * en autenticación (5 por ventana) y uno global pequeño para no hacer cientos de peticiones.
 * Va en su propio archivo: Jest le da una instancia nueva de la aplicación y de sus contadores.
 */
process.env.RATE_LIMIT_AUTH_MAX = '5';
process.env.RATE_LIMIT_GLOBAL_MAX = '20';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { api, unico, esperarEstado, cerrarConexiones } = require('../helpers') as typeof import('../helpers');

afterAll(cerrarConexiones);

describe('Rate limiting', () => {
  test('L-01 · El sexto intento de login en la ventana recibe 429, sin llegar a la base de datos', async () => {
    const credenciales = { correo: `l01.${unico()}@prueba.com`, password: 'Incorrecta#1234' };
    for (let i = 0; i < 5; i++) {
      esperarEstado(await api().post('/api/auth/login').send(credenciales), 401);
    }
    const sexto = await api().post('/api/auth/login').send(credenciales);

    esperarEstado(sexto, 429);
    expect(sexto.headers['retry-after']).toBeDefined();
  });

  test('L-03 · Cambiar X-Forwarded-For en cada intento no reinicia el límite', async () => {
    // El backend recibe las peticiones directamente (sin proxy delante): esa cabecera la escribe
    // el cliente, así que no puede servir para decidir de qué IP viene la petición.
    const credenciales = { correo: `l03.${unico()}@prueba.com`, password: 'Incorrecta#1234' };
    const estados: number[] = [];
    for (let i = 1; i <= 6; i++) {
      const res = await api().post('/api/auth/login').set('X-Forwarded-For', `203.0.113.${i}`).send(credenciales);
      estados.push(res.status);
    }

    expect(estados).toEqual([429, 429, 429, 429, 429, 429]);
  });

  test('L-02 · El límite global corta el resto de la API al superar 20 peticiones', async () => {
    const estados: number[] = [];
    for (let i = 0; i < 21; i++) estados.push((await api().get('/api/health')).status);

    // Las 6 peticiones de L-01 también cuentan: la ventana es la misma para toda la API.
    expect(estados.filter((e) => e === 429).length).toBeGreaterThan(0);
    expect(estados.at(-1)).toBe(429);
  });
});
