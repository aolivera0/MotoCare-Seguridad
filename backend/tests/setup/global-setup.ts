/**
 * Se ejecuta una vez antes de todas las pruebas:
 * crea la BD de pruebas si no existe y la deja en un estado conocido con init.sql + seed.sql.
 */
import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import { ADMIN_DATABASE_URL, NOMBRE_BD_PRUEBAS, TEST_DATABASE_URL } from './config';

export default async function globalSetup() {
  const admin = new Client({ connectionString: ADMIN_DATABASE_URL });
  await admin.connect();
  const existe = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [NOMBRE_BD_PRUEBAS]);
  if (existe.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${NOMBRE_BD_PRUEBAS}"`);
  }
  await admin.end();

  const raiz = path.resolve(__dirname, '../..');
  const bd = new Client({ connectionString: TEST_DATABASE_URL });
  await bd.connect();
  // init.sql borra y recrea todas las tablas; seed.sql carga los datos de ejemplo.
  await bd.query(fs.readFileSync(path.join(raiz, 'init.sql'), 'utf8'));
  await bd.query(fs.readFileSync(path.join(raiz, 'seed.sql'), 'utf8'));
  await bd.end();
}
