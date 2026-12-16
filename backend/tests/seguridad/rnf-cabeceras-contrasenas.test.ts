/**
 * Rama de Amado: cabeceras HTTP seguras (Helmet), CORS por lista blanca y política de contraseñas.
 */
import { api, unico, esperarEstado, cerrarConexiones } from '../helpers';
import { ProductoService } from '../../src/services/productos.service';

const FRONTEND = 'http://localhost:5173';
const AJENO = 'https://sitio-malicioso.example';

afterAll(cerrarConexiones);

describe('Cabeceras HTTP y CORS', () => {
  test('H-01 · Las respuestas llevan las cabeceras de seguridad y no revelan la tecnología', async () => {
    const res = await api().get('/api/health');

    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains; preload');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('H-02 · CORS solo autoriza al frontend; un origen ajeno recibe 403 y ninguna autorización', async () => {
    const propio = await api().get('/api/health').set('Origin', FRONTEND);
    const ajeno = await api().get('/api/health').set('Origin', AJENO);
    const preflight = await api().options('/api/auth/login').set('Origin', AJENO)
      .set('Access-Control-Request-Method', 'POST');

    esperarEstado(propio, 200);
    expect(propio.headers['access-control-allow-origin']).toBe(FRONTEND);
    esperarEstado(ajeno, 403);
    expect(ajeno.headers['access-control-allow-origin']).toBeUndefined();
    esperarEstado(preflight, 403);
  });

  test('H-03 · Un cuerpo JSON de más de 10 KB se rechaza con 413', async () => {
    const res = await api().post('/api/auth/login')
      .send({ correo: 'a@b.co', password: 'x'.repeat(20_000) });

    esperarEstado(res, 413);
  });
});

describe('Manejo de errores', () => {
  afterEach(() => jest.restoreAllMocks());

  test('H-04 · Un error interno responde un mensaje genérico, sin el texto de la base de datos', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(ProductoService, 'obtenerProductosPublicos')
      .mockRejectedValue(new Error('relation "Producto" does not exist at character 15'));

    const res = await api().get('/api/productos');

    esperarEstado(res, 500);
    expect(res.body).toEqual({ status: 'error', message: 'Error interno del servidor' });
    expect(JSON.stringify(res.body)).not.toContain('Producto');
  });

  test('H-05 · Un origen CORS rechazado deja una línea en el log, sin traza', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const aviso = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    await api().get('/api/health').set('Origin', AJENO);

    expect(error).not.toHaveBeenCalled();
    expect(aviso).toHaveBeenCalledTimes(1);
    expect(String(aviso.mock.calls[0][0])).not.toContain('\n    at ');
  });
});

describe('Política de contraseñas', () => {
  const registrar = (password: string) =>
    api().post('/api/auth/register').send({
      nombres: 'Ana', apellidos: 'Prueba', correo: `p.${unico()}@prueba.com`, password, rol: 'Comprador',
    });

  test.each([
    ['corta', 'Ab1!corta'],
    ['sin mayúscula', 'minuscula#2026'],
    ['sin minúscula', 'MAYUSCULA#2026'],
    ['sin número', 'SinNumeros#Aqui'],
    ['sin carácter especial', 'SinEspecial2026'],
  ])('P-01 · Rechaza una contraseña %s', async (_caso, password) => {
    const res = await registrar(password);

    esperarEstado(res, 400);
    expect(res.body.errors[0].campo).toBe('password');
  });

  test('P-02 · Acepta una contraseña que cumple todas las reglas', async () => {
    esperarEstado(await registrar('Moto$Segura2026'), 201);
  });

  test.each(['Password123!', 'P@ssw0rd2024!', 'Contraseña123*', 'Motocare2026!', 'Admin#2026'])(
    'P-05 · Rechaza una contraseña común con adornos: %s', async (password) => {
      const res = await registrar(password);

      esperarEstado(res, 400);
      expect(res.body.errors[0].mensaje).toContain('muy común');
    },
  );

  test('P-03 · 72 caracteres con ñ (más de 72 bytes) se rechazan: bcrypt ignoraría el resto', async () => {
    const password = `Aa1!${'ñ'.repeat(68)}`;
    expect(password).toHaveLength(72);

    const res = await registrar(password);

    esperarEstado(res, 400);
    expect(res.body.errors[0].mensaje).toContain('72 bytes');
  });

  test('P-04 · El restablecimiento aplica la misma política', async () => {
    const res = await api().post('/api/auth/reset-password')
      .send({ token: 'A'.repeat(43), password: 'abc123' });

    esperarEstado(res, 400);
    expect(res.body.errors.map((e: { campo: string }) => e.campo)).toContain('password');
  });
});
