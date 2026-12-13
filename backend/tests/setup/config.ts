/**
 * Conexión a la base de datos de pruebas.
 * Por defecto usa el contenedor de docker-compose con una BD aparte, `motocare_test`,
 * para no tocar los datos de desarrollo. Se puede cambiar con TEST_DATABASE_URL.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://motocare_user:motocare_password@localhost:5432/motocare_test';

/** Misma instancia de PostgreSQL, pero conectada a la BD de mantenimiento `postgres`. */
export const ADMIN_DATABASE_URL = TEST_DATABASE_URL.replace(/\/[^/?]+(\?|$)/, '/postgres$1');

export const NOMBRE_BD_PRUEBAS = new URL(TEST_DATABASE_URL).pathname.slice(1);
