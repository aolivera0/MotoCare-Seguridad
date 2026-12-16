/**
 * ============================================================================
 *  RNF-01 · Generador de secretos
 * ============================================================================
 *  Uso (desde backend/):   npm run secrets:generate
 *         rotar todo:      npm run secrets:generate -- --rotate
 *
 *  Qué hace:
 *   1. Crea (o completa) ../.env  → variables de Docker Compose para PostgreSQL.
 *      La contraseña de la BD son 24 bytes aleatorios en base64url (192 bits).
 *   2. Crea (o completa) ./.env   → a partir de .env.example, rellenando:
 *        JWT_SECRET, JWT_MFA_SECRET, DATA_ENCRYPTION_KEY
 *      con crypto.randomBytes(32) → 64 caracteres hex = 256 bits cada uno,
 *      y DATABASE_URL coherente con la contraseña de Docker.
 *   3. NO sobrescribe valores existentes salvo que se pase --rotate.
 *   4. Nunca imprime los secretos en consola: solo los nombres.
 *
 *  ⚠ Rotar DATA_ENCRYPTION_KEY deja ilegibles los secretos TOTP ya guardados:
 *    los usuarios con 2FA tendrían que volver a enrolarse.
 *  ⚠ Rotar JWT_SECRET cierra todas las sesiones activas (comportamiento deseado
 *    ante una filtración).
 * ============================================================================
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ROTAR = process.argv.includes('--rotate');
const BACKEND_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(BACKEND_DIR, '..');

const hex256 = () => crypto.randomBytes(32).toString('hex');
const passwordBD = () => crypto.randomBytes(24).toString('base64url');

/** Lee un archivo KEY=VALUE preservando comentarios y orden. */
function leerEnv(ruta: string): string[] {
  return fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8').split(/\r?\n/) : [];
}

function obtener(lineas: string[], clave: string): string | undefined {
  const linea = lineas.find((l) => l.startsWith(`${clave}=`));
  return linea ? linea.slice(clave.length + 1).trim() : undefined;
}

/** Asigna clave=valor si está vacía (o siempre, con --rotate). Devuelve true si cambió. */
function asignar(lineas: string[], clave: string, generar: () => string, forzar = ROTAR): boolean {
  const idx = lineas.findIndex((l) => l.startsWith(`${clave}=`));
  const actual = idx >= 0 ? lineas[idx].slice(clave.length + 1).trim() : '';
  if (actual && !forzar) return false;
  const nueva = `${clave}=${generar()}`;
  if (idx >= 0) lineas[idx] = nueva;
  else lineas.push(nueva);
  return true;
}

function escribir(ruta: string, lineas: string[]) {
  // 0o600: solo el dueño del archivo puede leerlo (ignorado en Windows).
  fs.writeFileSync(ruta, lineas.join('\n').replace(/\n*$/, '\n'), { mode: 0o600 });
}

// ---------------------------------------------------------------------------
// 1. .env de la raíz (lo lee docker-compose.yml)
// ---------------------------------------------------------------------------
const rutaRoot = path.join(ROOT_DIR, '.env');
let root = leerEnv(rutaRoot);
if (root.length === 0) root = leerEnv(path.join(ROOT_DIR, '.env.example'));
const cambiosRoot: string[] = [];
if (asignar(root, 'POSTGRES_USER', () => 'motocare_user', false)) cambiosRoot.push('POSTGRES_USER');
if (asignar(root, 'POSTGRES_DB', () => 'motocare_db', false)) cambiosRoot.push('POSTGRES_DB');
if (asignar(root, 'POSTGRES_PASSWORD', passwordBD)) cambiosRoot.push('POSTGRES_PASSWORD');
escribir(rutaRoot, root);

const pgUser = obtener(root, 'POSTGRES_USER')!;
const pgPass = obtener(root, 'POSTGRES_PASSWORD')!;
const pgDb = obtener(root, 'POSTGRES_DB')!;

// ---------------------------------------------------------------------------
// 2. backend/.env
// ---------------------------------------------------------------------------
const rutaBackend = path.join(BACKEND_DIR, '.env');
let back = leerEnv(rutaBackend);
if (back.length === 0) back = leerEnv(path.join(BACKEND_DIR, '.env.example'));
const cambiosBack: string[] = [];
for (const clave of ['JWT_SECRET', 'JWT_MFA_SECRET', 'DATA_ENCRYPTION_KEY', 'AUDIT_HMAC_KEY']) {
  if (asignar(back, clave, hex256)) cambiosBack.push(clave);
}
// La URL de la BD se regenera si la contraseña de Docker cambió.
const urlBD = `postgresql://${pgUser}:${encodeURIComponent(pgPass)}@127.0.0.1:5432/${pgDb}`;
if (asignar(back, 'DATABASE_URL', () => urlBD, cambiosRoot.includes('POSTGRES_PASSWORD'))) {
  cambiosBack.push('DATABASE_URL');
}
escribir(rutaBackend, back);

console.log('🔐 Secretos generados con crypto.randomBytes (los valores no se muestran).');
console.log(`   .env (raíz)    → ${cambiosRoot.length ? cambiosRoot.join(', ') : 'sin cambios'}`);
console.log(`   backend/.env   → ${cambiosBack.length ? cambiosBack.join(', ') : 'sin cambios'}`);
if (cambiosRoot.includes('POSTGRES_PASSWORD')) {
  console.log('\n⚠  La contraseña de PostgreSQL cambió. Si ya tenías el contenedor creado con la');
  console.log('   contraseña anterior, recréalo (borra los datos):  docker compose down -v && docker compose up -d');
  console.log('   y luego:  npm run db:init && npm run db:seed');
}
