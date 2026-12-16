/**
 * Conexión a la base de datos de pruebas.
 * Por defecto usa la misma instancia de PostgreSQL que backend/.env (la de desarrollo),
 * pero con una BD aparte, `motocare_test`, para no tocar los datos de desarrollo.
 * Se puede cambiar con TEST_DATABASE_URL.
 */
import dotenv from 'dotenv';
import path from 'path';

/** backend/.env leído sin modificar process.env (las pruebas definen su propio entorno). */
const envLocal = dotenv.config({ path: path.resolve(__dirname, '../../.env'), processEnv: {}, quiet: true }).parsed ?? {};

const urlDesarrollo = envLocal.DATABASE_URL;
const urlPorDefecto = urlDesarrollo ? urlDesarrollo.replace(/\/[^/?]+(\?|$)/, '/motocare_test$1') : undefined;

const url = process.env.TEST_DATABASE_URL || urlPorDefecto;
if (!url) {
  throw new Error(
    'No hay base de datos de pruebas: define TEST_DATABASE_URL o crea backend/.env con `npm run secrets:generate`.',
  );
}

export const TEST_DATABASE_URL: string = url;

/** Misma instancia de PostgreSQL, pero conectada a la BD de mantenimiento `postgres`. */
export const ADMIN_DATABASE_URL = TEST_DATABASE_URL.replace(/\/[^/?]+(\?|$)/, '/postgres$1');

export const NOMBRE_BD_PRUEBAS = new URL(TEST_DATABASE_URL).pathname.slice(1);
