/**
 * Demostración en vivo de los controles de seguridad de MotoCare.
 *
 *   npm run demo:ataques               → versión corta (5 pasos), avanza con Enter
 *   npm run demo:ataques -- --completo → agrega enumeración, X-Forwarded-For, CORS y variantes
 *   npm run demo:ataques -- --auto     → sin pausas manuales (3 s entre pasos)
 *   npm run demo:ataques -- --restaurar → deshace la alteración del log si la demo se cortó
 *
 * Ejecuta ataques reales contra TU backend local y muestra la respuesta de cada uno.
 * Pensado para proyectarlo junto al Monitor de seguridad (/admin/seguridad), donde cada
 * ataque aparece en el mismo momento.
 *
 * Cada "atacante" sale de una IP de loopback distinta (127.0.X.Y). En Linux todo 127.0.0.0/8
 * es local, así que no hace falta configurar nada. Así el rate limiting del atacante no
 * bloquea el navegador de quien presenta. La X cambia en cada ejecución para poder ensayar
 * varias veces seguidas sin esperar a que venza la ventana de 15 minutos.
 *
 * Solo para uso local: crea cuentas de demostración y altera (y restaura) un registro de la
 * auditoría en la base de datos de backend/.env.
 */
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import readline from 'readline';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const API = new URL(process.env.DEMO_API ?? `http://localhost:${process.env.PORT ?? 4000}/api`);
const AUTO = process.argv.includes('--auto');
/** Agrega enumeración de usuarios, X-Forwarded-For, CORS y más variantes de cada ataque. */
const COMPLETO = process.argv.includes('--completo');
const CAPTCHA_ACTIVO = Boolean(process.env.TURNSTILE_SECRET);
/** Las llaves de prueba de Cloudflare (1x…, 2x…, 3x…) aceptan cualquier token; las reales no. */
const CAPTCHA_REAL = CAPTCHA_ACTIVO && !/^[123]x0{20,}/.test(process.env.TURNSTILE_SECRET ?? '');
/** Con las llaves de PRUEBA de Cloudflare cualquier token pasa la verificación. */
const TOKEN_CAPTCHA = 'XXXX.DUMMY.TOKEN.XXXX';
const RESPALDO = path.join(os.tmpdir(), 'motocare-demo-respaldo.json');

const CUENTAS = {
  victima: { correo: 'laura.demo@motocare.com', password: 'Moto#Laura2026', nombres: 'Laura', rol: 'Comprador' },
  tiendaA: { correo: 'tienda.a.demo@motocare.com', password: 'Moto#TiendaA2026', nombres: 'Tienda A', rol: 'Vendedor' },
  tiendaB: { correo: 'tienda.b.demo@motocare.com', password: 'Moto#TiendaB2026', nombres: 'Tienda B', rol: 'Vendedor' },
};

// ─── Presentación en la terminal ──────────────────────────────────────────────
const c = {
  negrita: (s: string) => `\x1b[1m${s}\x1b[0m`,
  tenue: (s: string) => `\x1b[2m${s}\x1b[0m`,
  rojo: (s: string) => `\x1b[31m${s}\x1b[0m`,
  verde: (s: string) => `\x1b[32m${s}\x1b[0m`,
  amarillo: (s: string) => `\x1b[33m${s}\x1b[0m`,
  azul: (s: string) => `\x1b[36m${s}\x1b[0m`,
  fondo: (s: string) => `\x1b[44m\x1b[97m\x1b[1m${s}\x1b[0m`,
};

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function pausa(texto = 'Enter para continuar') {
  if (AUTO) return esperar(3000);
  await new Promise<void>((r) => rl.question(c.tenue(`\n   ⏎  ${texto}… `), () => r()));
}

function titulo(numero: string, nombre: string, explicacion: string) {
  console.log(`\n\n${c.fondo(` ${numero} · ${nombre} `)}`);
  console.log(c.tenue(`   ${explicacion}`));
}
const nota = (texto: string) => console.log(`   ${c.amarillo('▸')} ${texto}`);
const defensa = (texto: string) => console.log(`   ${c.verde('🛡  ' + texto)}`);

// ─── Atacantes: una IP de loopback por papel ──────────────────────────────────
const OCTETO = 1 + Math.floor(Math.random() * 250);
let usarIpPropia = process.platform === 'linux';
const IP = (n: number) => `127.0.${OCTETO}.${n}`;

interface Respuesta { estado: number; cuerpo: any; cabeceras: http.IncomingHttpHeaders; ms: number }

function peticion(
  metodo: string, ruta: string,
  { desde, cuerpo, cabeceras = {} }: { desde?: string; cuerpo?: unknown; cabeceras?: Record<string, string> } = {},
): Promise<Respuesta> {
  const datos = cuerpo === undefined ? undefined : JSON.stringify(cuerpo);
  const inicio = process.hrtime.bigint();
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: API.hostname === 'localhost' ? '127.0.0.1' : API.hostname,
      port: API.port,
      path: API.pathname.replace(/\/$/, '') + ruta,
      method: metodo,
      localAddress: usarIpPropia ? desde : undefined,
      headers: {
        'User-Agent': 'motocare-demo-ataques',
        ...(datos ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(datos) } : {}),
        ...cabeceras,
      },
    }, (res) => {
      let texto = '';
      res.on('data', (d) => (texto += d));
      res.on('end', () => {
        let json: any = texto;
        try { json = JSON.parse(texto); } catch { /* no era JSON */ }
        resolve({ estado: res.statusCode ?? 0, cuerpo: json, cabeceras: res.headers, ms: Number(process.hrtime.bigint() - inicio) / 1e6 });
      });
    });
    req.on('error', reject);
    if (datos) req.write(datos);
    req.end();
  });
}

/** Imprime la petición y la respuesta en una línea cada una. */
async function atacar(descripcion: string, metodo: string, ruta: string, opciones: Parameters<typeof peticion>[2] = {}) {
  const ip = usarIpPropia && opciones.desde ? opciones.desde : 'tu equipo';
  console.log(`\n   ${c.azul('→')} ${descripcion} ${c.tenue(`[${metodo} ${ruta} · desde ${ip}]`)}`);
  const r = await peticion(metodo, ruta, opciones);
  const mensaje = r.cuerpo?.errors?.[0]
    ? `${r.cuerpo.message}: ${r.cuerpo.errors.map((e: any) => `${e.campo} → ${e.mensaje}`).join('; ')}`
    : r.cuerpo?.message ?? r.cuerpo?.error ?? '';
  const color = r.estado < 300 ? c.verde : r.estado === 429 || r.estado === 403 || r.estado === 404 ? c.rojo : c.amarillo;
  console.log(`   ${c.azul('←')} ${color(c.negrita(String(r.estado)))} ${mensaje} ${c.tenue(`(${r.ms.toFixed(0)} ms)`)}`);
  await esperar(AUTO ? 600 : 350); // deja ver cada evento aparecer en el monitor
  return r;
}

const login = (correo: string, password: string, desde: string, conCaptcha = true) =>
  ({ desde, cuerpo: { correo, password, ...(conCaptcha && CAPTCHA_ACTIVO ? { turnstileToken: TOKEN_CAPTCHA } : {}) } });

// ─── Base de datos: cuentas de demostración y alteración del log ─────────────
async function conBd<T>(fn: (bd: Client) => Promise<T>): Promise<T> {
  const bd = new Client({ connectionString: process.env.DATABASE_URL });
  await bd.connect();
  try { return await fn(bd); } finally { await bd.end(); }
}

async function prepararCuentas() {
  return conBd(async (bd) => {
    const ids: Record<string, number> = {};
    for (const [clave, cuenta] of Object.entries(CUENTAS)) {
      const hash = await bcrypt.hash(cuenta.password, 10);
      const existente = await bd.query('SELECT id_usuario FROM "Usuario" WHERE lower(correo) = $1', [cuenta.correo]);
      if (existente.rows[0]) {
        ids[clave] = existente.rows[0].id_usuario;
        await bd.query(
          `UPDATE "Usuario" SET password_hash = $2, estado = 'Activo', intentos_fallidos = 0, bloqueado_hasta = NULL
            WHERE id_usuario = $1`, [ids[clave], hash]);
      } else {
        ids[clave] = (await bd.query(
          `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado)
           VALUES ($1, 'Demo', $2, $3, $4, 'Activo') RETURNING id_usuario`,
          [cuenta.nombres, cuenta.correo, hash, cuenta.rol])).rows[0].id_usuario;
      }
    }
    const producto = await bd.query(
      `SELECT id_producto FROM "Producto" WHERE id_vendedor = $1 AND nombre = 'Kit de arrastre (demo)'`, [ids.tiendaA]);
    const idProducto = producto.rows[0]?.id_producto ?? (await bd.query(
      `INSERT INTO "Producto" (id_vendedor, id_categoria, nombre, precio, stock, estado_moderacion)
       VALUES ($1, (SELECT min(id_categoria) FROM "Categoria"), 'Kit de arrastre (demo)', 185000, 4, 'Aprobado')
       RETURNING id_producto`, [ids.tiendaA])).rows[0].id_producto;
    return { ids, idProducto: idProducto as number };
  });
}

/** Cambia un registro de la auditoría saltándose el trigger, como haría el dueño de la BD. */
async function reescribirRegistro(bd: Client, id: number, accion: string, resultado: string) {
  await bd.query('BEGIN');
  await bd.query('ALTER TABLE "Auditoria" DISABLE TRIGGER USER');
  await bd.query('UPDATE "Auditoria" SET accion = $2, resultado = $3 WHERE id = $1', [id, accion, resultado]);
  await bd.query('ALTER TABLE "Auditoria" ENABLE TRIGGER USER');
  await bd.query('COMMIT');
}

async function restaurarLog(silencioso = false) {
  if (!fs.existsSync(RESPALDO)) {
    if (!silencioso) console.log('   No hay ningún registro alterado pendiente de restaurar.');
    return;
  }
  const original = JSON.parse(fs.readFileSync(RESPALDO, 'utf8'));
  await conBd((bd) => reescribirRegistro(bd, original.id, original.accion, original.resultado));
  fs.unlinkSync(RESPALDO);
  console.log(c.verde(`   Registro #${original.id} restaurado a su valor original: la cadena vuelve a cuadrar.`));
}

// ─── El guion ─────────────────────────────────────────────────────────────────
async function main() {
  if (process.argv.includes('--restaurar')) return restaurarLog();

  console.log(c.negrita('\nMotoCare · demostración de controles de seguridad'));
  console.log(c.tenue(`API: ${API.href} · CAPTCHA ${CAPTCHA_ACTIVO ? 'activo' : 'desactivado (sin TURNSTILE_SECRET)'}`));

  try {
    await peticion('GET', '/health');
  } catch {
    console.log(c.rojo(`\nNo hay backend en ${API.href}. Levántalo con "npx ts-node src/server.ts" en backend/.`));
    process.exit(1);
  }
  if (usarIpPropia) {
    try {
      await peticion('GET', '/health', { desde: IP(1) });
    } catch {
      usarIpPropia = false;
    }
  }
  if (!usarIpPropia) {
    console.log(c.amarillo('Aviso: no se pueden usar IPs de loopback distintas en este sistema. Todos los ataques saldrán de tu equipo,'));
    console.log(c.amarillo('así que el rate limiting también afectará a tu navegador durante 15 minutos.'));
  }

  const { idProducto } = await prepararCuentas();
  const tokenTiendaB = (await peticion('POST', '/auth/login', login(CUENTAS.tiendaB.correo, CUENTAS.tiendaB.password, IP(30)))).cuerpo?.data?.token;
  console.log(c.tenue(`Cuentas de demostración listas (víctima ${CUENTAS.victima.correo}, Tienda A y Tienda B). Producto de Tienda A: #${idProducto}.`));
  console.log(c.tenue('Abre el Monitor de seguridad (/admin/seguridad) como administrador y pulsa "Reiniciar contadores".'));
  await pausa('Enter para empezar');

  let paso = 0;
  const siguiente = (nombre: string, explicacion: string) => titulo(String(++paso), nombre, explicacion);

  // CAPTCHA
  siguiente('Bot contra el CAPTCHA', 'Un script automatizado intenta iniciar sesión sin resolver el desafío de Cloudflare Turnstile.');
  if (CAPTCHA_ACTIVO) {
    await atacar('Sin token', 'POST', '/auth/login', login(CUENTAS.victima.correo, '123456', IP(10), false));
    if (CAPTCHA_REAL) {
      await atacar('Con un token inventado', 'POST', '/auth/login', { desde: IP(10), cuerpo: { correo: CUENTAS.victima.correo, password: '123456', turnstileToken: 'token-falsificado-por-el-bot' } });
    }
    defensa('El servidor consulta a Cloudflare cada token: sin uno válido no se llega ni a revisar la contraseña.');
    if (CAPTCHA_REAL) {
      nota('Con llaves reales un script no puede conseguir tokens válidos, así que el resto del guion no pasaría del CAPTCHA.');
      nota('Para las demás defensas, usa las llaves de prueba (docs/DEMO.md).');
      return;
    }
    nota('Con las llaves de prueba, desde aquí el atacante usa un token aceptado (como si resolviera el CAPTCHA).');
  } else {
    nota('CAPTCHA desactivado: define TURNSTILE_SECRET en backend/.env para incluir este paso.');
  }
  await pausa();

  // Fuerza bruta, bloqueo y rate limiting
  siguiente('Fuerza bruta contra una cuenta', `Diccionario de contraseñas contra ${CUENTAS.victima.correo}.`);
  for (const intento of ['123456', 'password', 'motocare', 'Laura2026', 'Moto#2026']) {
    await atacar(`Probar "${intento}"`, 'POST', '/auth/login', login(CUENTAS.victima.correo, intento, IP(11)));
  }
  defensa('Al quinto fallo la cuenta queda bloqueada 15 minutos.');
  await atacar('Sexto intento desde la misma IP', 'POST', '/auth/login', login(CUENTAS.victima.correo, 'Moto2026!', IP(11)));
  defensa('Rate limiting: más de 5 intentos por IP en 15 minutos reciben 429.');
  if (COMPLETO) {
    await atacar('Falsificar la IP con X-Forwarded-For: 203.0.113.7', 'POST', '/auth/login', { ...login(CUENTAS.victima.correo, 'qwerty', IP(11)), cabeceras: { 'X-Forwarded-For': '203.0.113.7' } });
    defensa('Sigue en 429: sin un proxy propio configurado esa cabecera se ignora.');
  }
  await atacar('Desde otra IP, con la contraseña CORRECTA', 'POST', '/auth/login', login(CUENTAS.victima.correo, CUENTAS.victima.password, IP(12)));
  defensa('Rechazada: el bloqueo es por cuenta. Cambiar de IP no sirve.');
  await pausa();

  if (COMPLETO) {
    siguiente('Enumeración de usuarios', '¿Se puede saber si un correo está registrado comparando las respuestas o su tiempo?');
    const a = await atacar('Correo que NO existe', 'POST', '/auth/login', login('nadie.registrado@motocare.com', 'Moto#2026x', IP(13)));
    const b = await atacar('Correo que existe, contraseña errónea', 'POST', '/auth/login', login(CUENTAS.tiendaA.correo, 'Moto#2026x', IP(13)));
    const d = await atacar('Cuenta bloqueada, contraseña correcta', 'POST', '/auth/login', login(CUENTAS.victima.correo, CUENTAS.victima.password, IP(13)));
    const iguales = JSON.stringify(a.cuerpo) === JSON.stringify(b.cuerpo) && JSON.stringify(b.cuerpo) === JSON.stringify(d.cuerpo);
    defensa(`Misma respuesta en los tres casos (${iguales ? 'idénticas' : 'DIFERENTES'}) y tiempos parecidos: ${[a, b, d].map((r) => `${r.ms.toFixed(0)} ms`).join(' / ')}.`);
    await pausa();
  }

  // Inyección
  siguiente('Inyección SQL y XSS', 'Entradas maliciosas en los formularios.');
  await atacar("Login con correo = ' OR '1'='1' --", 'POST', '/auth/login', login("' OR '1'='1' --", 'x', IP(14)));
  if (COMPLETO) await atacar('Id de producto = 1 OR 1=1', 'GET', `/productos/${encodeURIComponent('1 OR 1=1')}/resenas`, { desde: IP(14) });
  await atacar('Registro con nombre <script>alert(1)</script>', 'POST', '/auth/register', {
    desde: IP(14),
    cuerpo: { nombres: '<script>alert(1)</script>', apellidos: 'Prueba', correo: 'xss.demo@motocare.com', password: 'Moto#Xss2026', rol: 'Comprador', ...(CAPTCHA_ACTIVO ? { turnstileToken: TOKEN_CAPTCHA } : {}) },
  });
  defensa('Validación estricta antes de la base de datos (400) y consultas parametrizadas.');
  await pausa();

  // Control de acceso
  siguiente('Control de acceso', 'Tienda B, con una sesión válida, intenta lo que no le corresponde.');
  const auth = { Authorization: `Bearer ${tokenTiendaB}` };
  await atacar(`Borrar el producto #${idProducto} de Tienda A`, 'DELETE', `/productos/${idProducto}`, { desde: IP(15), cabeceras: auth });
  defensa('404: solo el dueño o un administrador puede borrarlo.');
  if (COMPLETO) {
    await atacar('Entrar a la administración de usuarios', 'GET', '/admin/usuarios', { desde: IP(15), cabeceras: auth });
    defensa('403: la ruta es solo para el rol Admin.');
  }
  const [cab, carga, firma] = String(tokenTiendaB).split('.');
  const cargaFalsa = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(carga, 'base64url').toString()), rol: 'Admin' })).toString('base64url');
  await atacar('Editar su JWT para decir rol "Admin"', 'GET', '/admin/usuarios', { desde: IP(15), cabeceras: { Authorization: `Bearer ${cab}.${cargaFalsa}.${firma}` } });
  defensa('401: la firma del token ya no coincide y sin el secreto del servidor no se puede rehacer.');
  await pausa();

  if (COMPLETO) {
    siguiente('CORS y cabeceras HTTP', 'Una página maliciosa intenta usar la API desde el navegador de la víctima.');
    await atacar('Petición con Origin: https://sitio-malicioso.example', 'GET', '/health', { desde: IP(16), cabeceras: { Origin: 'https://sitio-malicioso.example' } });
    const h = await peticion('GET', '/health', { desde: IP(16) });
    for (const nombre of ['content-security-policy', 'strict-transport-security', 'x-frame-options', 'x-content-type-options']) {
      console.log(`   ${c.verde('✓')} ${nombre}: ${c.tenue(String(h.cabeceras[nombre]).slice(0, 90))}`);
    }
    await pausa();
  }

  // Manipulación del log
  siguiente('Borrar el rastro en la auditoría', 'Alguien con acceso a la base de datos intenta ocultar el bloqueo de la cuenta.');
  await conBd(async (bd) => {
    const fila = (await bd.query(
      `SELECT id, accion, resultado FROM "Auditoria" WHERE accion = 'CUENTA_BLOQUEADA' AND correo = $1 ORDER BY id DESC LIMIT 1`,
      [CUENTAS.victima.correo])).rows[0];
    if (!fila) return nota('No se encontró el registro del bloqueo; se omite este paso.');

    console.log(`\n   ${c.azul('→')} DELETE FROM "Auditoria" WHERE id = ${fila.id}`);
    try {
      await bd.query('DELETE FROM "Auditoria" WHERE id = $1', [fila.id]);
    } catch (error: any) {
      console.log(`   ${c.azul('←')} ${c.rojo(error.message)}`);
    }
    defensa('La tabla es de solo inserción. Como dueño de la base, el atacante desactiva el trigger y la cambia:');

    fs.writeFileSync(RESPALDO, JSON.stringify(fila));
    console.log(`\n   ${c.azul('→')} UPDATE "Auditoria" SET accion = 'LOGIN', resultado = 'EXITO' WHERE id = ${fila.id}`);
    await reescribirRegistro(bd, fila.id, 'LOGIN', 'EXITO');
    console.log(`   ${c.azul('←')} ${c.amarillo('UPDATE 1')} ${c.tenue('(el bloqueo ahora parece un login exitoso)')}`);
    defensa(`Mira el monitor: la cadena HMAC marca el registro #${fila.id} como alterado.`);
  });
  await pausa('Enter para restaurar el registro y terminar');
  await restaurarLog(true);

  console.log(`\n${c.fondo(' Fin de la demostración ')}`);
  console.log(c.tenue('Resultados en el Monitor de seguridad. Para repetirla, vuelve a ejecutar el guion: usa IPs nuevas y reinicia las cuentas.\n'));
}

// Si la demo se interrumpe con el log alterado, se restaura antes de salir.
process.on('SIGINT', async () => {
  await restaurarLog(true).catch(() => undefined);
  process.exit(130);
});

main()
  .catch(async (error) => {
    console.error(c.rojo(`\nError: ${error.message}`));
    await restaurarLog(true).catch(() => undefined);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
