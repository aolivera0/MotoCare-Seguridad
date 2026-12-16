/**
 * ============================================================================
 *  Pruebas automatizadas de seguridad · RNF-01, RNF-08, RNF-14
 * ============================================================================
 *  Ejecuta los casos de prueba del documento de RNF (CP-01, CP-02, CP-15 a
 *  CP-18, CP-29, CP-30) y pruebas unitarias de las primitivas criptográficas.
 *
 *  Requisitos: PostgreSQL arriba con init + seed aplicados.
 *      cd backend
 *      npm run db:init && npm run db:seed
 *      npm run test:security
 *
 *  ⚠ Modifica datos de prueba (contraseña de maria@motocare.com, 2FA de
 *    admin@motocare.com). Al terminar, vuelve a correr `npm run db:seed`.
 * ============================================================================
 */
// Forzamos la bandeja de correo simulada (el token se lee del archivo .html)
process.env.SENDGRID_API_KEY = '';
// Estas pruebas cubren secretos, recuperación y 2FA: el rate limiting y el CAPTCHA se prueban en Jest.
process.env.RATE_LIMIT_AUTH_MAX = '100000';
process.env.RATE_LIMIT_GLOBAL_MAX = '100000';
process.env.TURNSTILE_SECRET = '';
process.env.NODE_ENV = 'test';

import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';

const BACKEND = path.resolve(__dirname, '..');
let pasaron = 0;
let fallaron = 0;

function check(id: string, descripcion: string, condicion: boolean, detalle = '') {
  if (condicion) pasaron++;
  else fallaron++;
  console.log(`${condicion ? '✅' : '❌'} ${id.padEnd(7)} ${descripcion}${detalle ? `  → ${detalle}` : ''}`);
}

/** Arranca el servidor en un proceso hijo con un entorno controlado y SIN .env. */
function arrancarAislado(env: Record<string, string>): Promise<{ code: number | null; salida: string; puertoAbierto: boolean }> {
  return new Promise((resolve) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'motocare-cp01-')); // sin .env
    const puerto = String(41000 + Math.floor(Math.random() * 1000));
    const hijo = spawn(
      process.execPath,
      ['-r', require.resolve('ts-node/register/transpile-only'), path.join(BACKEND, 'src', 'server.ts')],
      { cwd, env: { PATH: process.env.PATH!, TS_NODE_PROJECT: path.join(BACKEND, 'tsconfig.json'), PORT: puerto, ...env } }
    );
    let salida = '';
    hijo.stdout.on('data', (d) => (salida += d));
    hijo.stderr.on('data', (d) => (salida += d));
    const t = setTimeout(() => hijo.kill(), 15000);
    hijo.on('exit', (code) => {
      clearTimeout(t);
      const s = net.connect(Number(puerto), '127.0.0.1');
      s.on('connect', () => { s.destroy(); resolve({ code, salida, puertoAbierto: true }); });
      s.on('error', () => resolve({ code, salida, puertoAbierto: false }));
    });
  });
}

async function main() {
  // ==========================================================================
  // RNF-01 · CP-01: arrancar sin secretos
  // ==========================================================================
  console.log('\n── RNF-01 · Gestión segura de secretos ──────────────────────────');
  const hex = () => crypto.randomBytes(32).toString('hex');
  const base = { DATABASE_URL: 'postgresql://u:clave_fuerte@127.0.0.1:5432/x', JWT_MFA_SECRET: hex(), DATA_ENCRYPTION_KEY: hex(), AUDIT_HMAC_KEY: hex() };

  let r = await arrancarAislado(base);
  check('CP-01', 'Sin JWT_SECRET el proceso termina con error explícito', r.code === 1 && /JWT_SECRET/.test(r.salida));
  check('CP-01b', 'Sin JWT_SECRET no abre el puerto', !r.puertoAbierto);

  r = await arrancarAislado({ ...base, JWT_SECRET: 'fallback_secret' });
  check('CP-01c', "Rechaza el valor por defecto 'fallback_secret'", r.code === 1 && /valor por defecto/.test(r.salida));

  r = await arrancarAislado({ ...base, JWT_SECRET: 'abc123' });
  check('CP-01d', 'Rechaza secretos de menos de 256 bits', r.code === 1 && /256 bits/.test(r.salida));

  r = await arrancarAislado({ ...base, JWT_SECRET: base.JWT_MFA_SECRET });
  check('CP-01e', 'Rechaza reutilizar el mismo secreto en dos usos', r.code === 1 && /distintos/.test(r.salida));

  r = await arrancarAislado({ ...base, DATABASE_URL: 'postgresql://motocare_user:motocare_password@127.0.0.1:5432/db', JWT_SECRET: hex() });
  check('CP-01f', 'Rechaza la contraseña de BD por defecto', r.code === 1 && /motocare_password/.test(r.salida));

  r = await arrancarAislado({ ...base, JWT_SECRET: hex(), NODE_ENV: 'production', TURNSTILE_SECRET: '' });
  check('CP-01g', 'En producción no arranca sin TURNSTILE_SECRET (el CAPTCHA no se omite en silencio)',
    r.code === 1 && /TURNSTILE_SECRET/.test(r.salida) && !r.puertoAbierto);

  const compose = fs.readFileSync(path.join(BACKEND, '..', 'docker-compose.yml'), 'utf8');
  check('CP-02b', 'docker-compose publica PostgreSQL solo en 127.0.0.1 y sin contraseña fija',
    compose.includes('"127.0.0.1:5432:5432"') && !compose.includes('motocare_password') && compose.includes('POSTGRES_PASSWORD:?'));
  const gi = fs.readFileSync(path.join(BACKEND, '..', '.gitignore'), 'utf8');
  check('CP-02c', '.env y credenciales.txt ignorados por git; credenciales.txt eliminado',
    gi.includes('.env') && gi.includes('credenciales.txt') && !fs.existsSync(path.join(BACKEND, '..', 'credenciales.txt')));

  // A partir de aquí, la app real en este mismo proceso (usa backend/.env)
  const { default: app } = await import('../src/app');
  const { pool } = await import('../src/utils/db');
  const { config } = await import('../src/config/env');
  const { generarTotp, hotp, base32Decode } = await import('../src/utils/totp');
  const { cifrar, descifrar, sha256Hex } = await import('../src/utils/crypto');
  const jwt = (await import('jsonwebtoken')).default;

  const server = app.listen(0);
  const URL_API = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const api = async (metodo: string, ruta: string, body?: unknown, token?: string) => {
    const res = await fetch(URL_API + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const texto = await res.text();
    let json: any = null;
    try { json = JSON.parse(texto); } catch { /* no JSON */ }
    return { status: res.status, json, texto };
  };

  // CP-02: JWT forjado con el antiguo secreto por defecto
  const forjado = jwt.sign({ id_usuario: 1, rol: 'Admin', tv: 0, typ: 'sesion' }, 'fallback_secret');
  const rForjado = await api('GET', '/admin/usuarios', undefined, forjado);
  check('CP-02', "JWT Admin firmado con 'fallback_secret' → 401", rForjado.status === 401, `HTTP ${rForjado.status}`);
  const sinAlg = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') + '.' +
    Buffer.from('{"id_usuario":1,"rol":"Admin","tv":0,"typ":"sesion"}').toString('base64url') + '.';
  check('CP-02d', "JWT con alg 'none' → 401", (await api('GET', '/admin/usuarios', undefined, sinAlg)).status === 401);

  // ==========================================================================
  // RNF-08 · Recuperación con token de un solo uso
  // ==========================================================================
  console.log('\n── RNF-08 · Recuperación de contraseña ─────────────────────────');
  const OUTBOX = path.join(BACKEND, '.mail-outbox');
  fs.rmSync(OUTBOX, { recursive: true, force: true });
  const esperarToken = async (): Promise<string> => {
    for (let i = 0; i < 50; i++) {
      await new Promise((ok) => setTimeout(ok, 100));
      if (!fs.existsSync(OUTBOX)) continue;
      const archivos = fs.readdirSync(OUTBOX).sort();
      if (archivos.length) {
        const html = fs.readFileSync(path.join(OUTBOX, archivos[archivos.length - 1]), 'utf8');
        fs.rmSync(path.join(OUTBOX, archivos[archivos.length - 1]));
        const m = html.match(/token=([A-Za-z0-9_-]{43})/);
        if (m) return m[1];
      }
    }
    throw new Error('No llegó el correo simulado');
  };

  const CORREO = 'maria@motocare.com';
  const login0 = await api('POST', '/auth/login', { correo: CORREO, password: 'admin123' });
  const jwtAnterior = login0.json?.data?.token;
  check('CP-17a', 'Sesión previa válida antes del cambio', (await api('GET', '/auth/me', undefined, jwtAnterior)).status === 200);

  const rExiste = await api('POST', '/auth/forgot-password', { correo: CORREO });
  const token1 = await esperarToken();
  const rNoExiste = await api('POST', '/auth/forgot-password', { correo: 'nadie.existe@motocare.com' });
  await new Promise((ok) => setTimeout(ok, 500));
  const outboxTrasInexistente = fs.existsSync(OUTBOX) ? fs.readdirSync(OUTBOX).length : 0;
  check('CP-15', 'Respuesta idéntica (código y cuerpo) exista o no el correo',
    rExiste.status === rNoExiste.status && rExiste.texto === rNoExiste.texto, `HTTP ${rExiste.status}`);
  check('CP-15b', 'La respuesta no incluye enlace, token ni preview_url',
    !/preview_url|token|http/i.test(rExiste.texto));
  check('CP-15c', 'Correo inexistente no genera correo', outboxTrasInexistente === 0);

  // Un segundo enlace anula el primero
  await api('POST', '/auth/forgot-password', { correo: CORREO });
  const token2 = await esperarToken();
  const rViejo = await api('POST', '/auth/reset-password', { token: token1, password: 'NuevaClave2026!' });
  check('CP-16a', 'Pedir un enlace nuevo invalida el anterior', rViejo.status === 400, `HTTP ${rViejo.status}`);

  // CP-18: solo hashes en la BD
  const filas = await pool.query('SELECT token_hash FROM "TokenRecuperacion"');
  check('CP-18', 'La BD guarda solo SHA-256 (64 hex), nunca el token en claro',
    filas.rows.length > 0 &&
    filas.rows.every((f: any) => /^[0-9a-f]{64}$/.test(f.token_hash)) &&
    filas.rows.some((f: any) => f.token_hash === sha256Hex(token2)) &&
    !filas.rows.some((f: any) => f.token_hash.includes(token2)));

  // CP-16: primer uso 200, segundo 400
  const uso1 = await api('POST', '/auth/reset-password', { token: token2, password: 'NuevaClave2026!' });
  const uso2 = await api('POST', '/auth/reset-password', { token: token2, password: 'OtraClave2026!' });
  check('CP-16', 'Primer uso 200, reutilización 400', uso1.status === 200 && uso2.status === 400, `${uso1.status} / ${uso2.status}`);

  // Carrera: 5 peticiones simultáneas con el mismo token → solo una gana
  await api('POST', '/auth/forgot-password', { correo: CORREO });
  const token3 = await esperarToken();
  const carrera = await Promise.all(
    Array.from({ length: 5 }, () => api('POST', '/auth/reset-password', { token: token3, password: 'NuevaClave2026!' }))
  );
  check('CP-16b', '5 usos simultáneos del mismo token → exactamente uno exitoso',
    carrera.filter((x) => x.status === 200).length === 1, carrera.map((x) => x.status).join(','));

  // CP-17: token vencido y JWT anterior
  await api('POST', '/auth/forgot-password', { correo: CORREO });
  const token4 = await esperarToken();
  await pool.query(`UPDATE "TokenRecuperacion" SET expira_en = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE token_hash = $1`, [sha256Hex(token4)]);
  const vencido = await api('POST', '/auth/reset-password', { token: token4, password: 'NuevaClave2026!' });
  check('CP-17', 'Token vencido → 400', vencido.status === 400, `HTTP ${vencido.status}`);
  const meAnterior = await api('GET', '/auth/me', undefined, jwtAnterior);
  check('CP-17b', 'JWT emitido antes del restablecimiento → 401', meAnterior.status === 401, `HTTP ${meAnterior.status}`);
  const loginNuevo = await api('POST', '/auth/login', { correo: CORREO, password: 'NuevaClave2026!' });
  check('CP-16c', 'La nueva contraseña funciona', loginNuevo.status === 200 && !!loginNuevo.json?.data?.token);
  const malformado = await api('POST', '/auth/reset-password', { token: "x' OR '1'='1", password: 'NuevaClave2026!' });
  check('CP-16d', 'Token con formato inválido rechazado por validación', malformado.status === 400);

  // ==========================================================================
  // RNF-14 · TOTP
  // ==========================================================================
  console.log('\n── RNF-14 · Doble factor TOTP ──────────────────────────────────');
  // Vectores oficiales RFC 6238, Apéndice B (8 dígitos)
  const K1 = Buffer.from('12345678901234567890');
  const K256 = Buffer.from('12345678901234567890123456789012');
  const K512 = Buffer.from('1234567890123456789012345678901234567890123456789012345678901234');
  const vectores: Array<[number, string, string, string]> = [
    [59, '94287082', '46119246', '90693936'],
    [1111111109, '07081804', '68084774', '25091201'],
    [1234567890, '89005924', '91819424', '93441116'],
    [20000000000, '65353130', '77737706', '47863826'],
  ];
  const okVectores = vectores.every(([t, s1, s256, s512]) => {
    const c = BigInt(Math.floor(t / 30));
    return hotp(K1, c, 8, 'sha1') === s1 && hotp(K256, c, 8, 'sha256') === s256 && hotp(K512, c, 8, 'sha512') === s512;
  });
  check('TOTP-1', 'Implementación coincide con los vectores RFC 6238 (SHA1/256/512)', okVectores);

  const c1 = cifrar('SECRETO', 'usuario:1:totp');
  const c2 = cifrar('SECRETO', 'usuario:1:totp');
  check('CP-28b', 'AES-GCM: cifrar dos veces da resultados distintos (IV aleatorio)', c1 !== c2 && descifrar(c1, 'usuario:1:totp') === 'SECRETO');
  let aadFalla = false;
  try { descifrar(c1, 'usuario:2:totp'); } catch { aadFalla = true; }
  check('CP-28c', 'AES-GCM: secreto copiado a otro usuario no se descifra (AAD)', aadFalla);

  // CP-29: Admin obligado a configurar 2FA
  const ADMIN = { correo: 'admin@motocare.com', password: 'admin123' };
  const l1 = await api('POST', '/auth/login', ADMIN);
  check('CP-29a', 'Admin sin 2FA no recibe sesión: debe configurarlo',
    l1.status === 200 && l1.json?.data?.mfa_configuracion_requerida === true && !l1.json?.data?.token);
  const tokenConfig = l1.json.data.mfa_token;
  check('CP-30a', 'El token temporal no sirve para /api/admin', (await api('GET', '/admin/usuarios', undefined, tokenConfig)).status === 401);

  const conf = await api('POST', '/auth/2fa/configurar', undefined, tokenConfig);
  const secreto = new URL(conf.json.data.otpauth_uri).searchParams.get('secret')!;
  check('RNF14-a', 'Secreto de 160 bits y QR generado', base32Decode(secreto).length === 20 && conf.json.data.qr_data_url.startsWith('data:image/png;base64,'));
  const filaAdmin = await pool.query('SELECT totp_secreto_pendiente FROM "Usuario" WHERE correo = $1', [ADMIN.correo]);
  check('RNF14-b', 'El secreto se guarda cifrado (v1:iv:tag:cifrado), no en claro',
    /^v1:[^:]+:[^:]+:[^:]+$/.test(filaAdmin.rows[0].totp_secreto_pendiente) && !filaAdmin.rows[0].totp_secreto_pendiente.includes(secreto));

  const malo = await api('POST', '/auth/2fa/activar', { codigo: '000000' }, tokenConfig);
  const act = await api('POST', '/auth/2fa/activar', { codigo: generarTotp(secreto) }, tokenConfig);
  const respaldos: string[] = act.json?.data?.codigos_respaldo ?? [];
  check('RNF14-c', 'Activación: código erróneo 401, correcto entrega sesión + 10 códigos de respaldo',
    malo.status === 401 && act.status === 200 && !!act.json.data.token && respaldos.length === 10, `${malo.status} / ${act.status}`);
  const hashesBD = await pool.query('SELECT codigo_hash FROM "CodigoRespaldo" c JOIN "Usuario" u USING (id_usuario) WHERE u.correo = $1', [ADMIN.correo]);
  check('RNF14-d', 'Códigos de respaldo guardados solo como HMAC-SHA256',
    hashesBD.rows.length === 10 && hashesBD.rows.every((f: any) => /^[0-9a-f]{64}$/.test(f.codigo_hash)) &&
    !hashesBD.rows.some((f: any) => respaldos.some((c) => f.codigo_hash.includes(c.replace('-', '')))));

  // Login con 2FA activo
  const l2 = await api('POST', '/auth/login', ADMIN);
  const mfaToken = l2.json?.data?.mfa_token;
  check('CP-29b', 'Login con 2FA activo devuelve mfa_requerido sin sesión', l2.json?.data?.mfa_requerido === true && !l2.json?.data?.token);
  const sinCodigo = await api('POST', '/auth/2fa/verificar', {}, mfaToken);
  const erroneo = await api('POST', '/auth/2fa/verificar', { codigo: '123456' }, mfaToken);
  // Código del siguiente intervalo (+30 s, dentro de la ventana ±1) para no chocar con el usado al activar.
  const codigoValido = generarTotp(secreto, Date.now() + 30_000);
  const valido = await api('POST', '/auth/2fa/verificar', { codigo: codigoValido }, mfaToken);
  check('CP-29', 'Sin código 400, código erróneo 401, código válido 200 con sesión',
    sinCodigo.status === 400 && erroneo.status === 401 && valido.status === 200 && !!valido.json?.data?.token,
    `${sinCodigo.status} / ${erroneo.status} / ${valido.status}`);
  check('CP-29c', 'La sesión obtenida con 2FA accede a /api/admin', (await api('GET', '/admin/usuarios', undefined, valido.json?.data?.token)).status === 200);

  // CP-30: reutilización
  const l3 = await api('POST', '/auth/login', ADMIN);
  const reuso = await api('POST', '/auth/2fa/verificar', { codigo: codigoValido }, l3.json.data.mfa_token);
  check('CP-30', 'Reutilizar un código TOTP ya aceptado → 401', reuso.status === 401, `HTTP ${reuso.status}`);
  check('CP-30b', 'Token temporal mfa_verificar contra /api/admin → 401', (await api('GET', '/admin/usuarios', undefined, l3.json.data.mfa_token)).status === 401);
  const r1 = await api('POST', '/auth/2fa/verificar', { codigo_respaldo: respaldos[0] }, l3.json.data.mfa_token);
  const r2 = await api('POST', '/auth/2fa/verificar', { codigo_respaldo: respaldos[0] }, l3.json.data.mfa_token);
  check('CP-30c', 'Código de respaldo: primer uso 200, segundo 401', r1.status === 200 && r2.status === 401, `${r1.status} / ${r2.status}`);
  const desact = await api('POST', '/auth/2fa/desactivar', { password: ADMIN.password, codigo_respaldo: respaldos[1] }, r1.json?.data?.token);
  check('RNF14-e', 'Un Admin no puede desactivar el 2FA obligatorio', desact.status === 403);

  // Fuerza bruta: 5 fallos → bloqueo
  // Se parte de 0 fallos (los fallos anteriores de esta suite también cuentan si son consecutivos)
  await pool.query('UPDATE "Usuario" SET totp_intentos_fallidos = 0 WHERE correo = $1', [ADMIN.correo]);
  const l4 = await api('POST', '/auth/login', ADMIN);
  const estados: number[] = [];
  for (let i = 0; i < 6; i++) estados.push((await api('POST', '/auth/2fa/verificar', { codigo: '999999' }, l4.json.data.mfa_token)).status);
  const trasBloqueo = await api('POST', '/auth/2fa/verificar', { codigo: generarTotp(secreto, Date.now() + 30_000) }, l4.json.data.mfa_token);
  check('RNF14-f', 'Tras 5 códigos erróneos se bloquea 15 min (incluso con código válido) → 429',
    estados.slice(0, 5).every((s) => s === 401) && estados[5] === 429 && trasBloqueo.status === 429, estados.join(','));
  await pool.query('UPDATE "Usuario" SET totp_bloqueado_hasta = NULL WHERE correo = $1', [ADMIN.correo]);

  // CP-28: alterar un byte del secreto cifrado
  const fila = await pool.query('SELECT totp_secreto_cifrado FROM "Usuario" WHERE correo = $1', [ADMIN.correo]);
  const partes = fila.rows[0].totp_secreto_cifrado.split(':');
  const datos = Buffer.from(partes[3], 'base64'); datos[0] ^= 0x01; partes[3] = datos.toString('base64');
  await pool.query('UPDATE "Usuario" SET totp_secreto_cifrado = $1 WHERE correo = $2', [partes.join(':'), ADMIN.correo]);
  const l5 = await api('POST', '/auth/login', ADMIN);
  const alterado = await api('POST', '/auth/2fa/verificar', { codigo: generarTotp(secreto, Date.now() + 30_000) }, l5.json.data.mfa_token);
  check('CP-28', 'Secreto alterado en BD: GCM lo detecta, error controlado y sin sesión',
    alterado.status === 500 && !alterado.json?.data?.token && /Contacta a soporte/.test(alterado.json?.message ?? ''), `HTTP ${alterado.status}`);

  // Comprador puede activar y desactivar voluntariamente
  const comp = await api('POST', '/auth/login', { correo: 'juan.perez@gmail.com', password: 'MotoFan1' });
  const tComp = comp.json?.data?.token;
  const confC = await api('POST', '/auth/2fa/configurar', undefined, tComp);
  const secC = new URL(confC.json.data.otpauth_uri).searchParams.get('secret')!;
  const actC = await api('POST', '/auth/2fa/activar', { codigo: generarTotp(secC) }, tComp);
  const desC = await api('POST', '/auth/2fa/desactivar', { password: 'MotoFan1', codigo: generarTotp(secC, Date.now() + 30_000) }, tComp);
  check('RNF14-g', 'Comprador: 2FA opcional, se activa y desactiva con contraseña + código',
    comp.status === 200 && !!tComp && actC.status === 200 && !actC.json.data.token && desC.status === 200, `${actC.status} / ${desC.status}`);

  // CP-06 (parcial): el log no contiene tokens. Se revisa la salida capturada arriba.
  console.log(`\nResultado: ${pasaron} pasaron, ${fallaron} fallaron.`);
  console.log('⚠  Restaura los datos de prueba con: npm run db:seed\n');
  server.close();
  await pool.end();
  process.exit(fallaron ? 1 : 0);
}

main().catch((e) => {
  console.error('Error ejecutando las pruebas:', e);
  process.exit(1);
});
