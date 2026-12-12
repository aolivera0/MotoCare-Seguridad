import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { config } from '../src/config/env'; // RNF-01: misma validación que el servidor

const pool = new Pool({
  connectionString: config.DATABASE_URL,
});

/**
 * Ejecuta los archivos de backend/migrations en orden alfabético.
 * Las migraciones son idempotentes (IF NOT EXISTS), por lo que es seguro
 * volver a correrlas sobre una base con datos.
 */
export async function runMigrations(p: Pool) {
  const dir = path.join(process.cwd(), 'migrations');
  if (!fs.existsSync(dir)) return;
  for (const archivo of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    console.log(`Aplicando migración ${archivo}...`);
    await p.query(fs.readFileSync(path.join(dir, archivo), 'utf8'));
  }
}

async function runInit() {
  const soloMigrar = process.argv.includes('--migrate-only');
  try {
    if (!soloMigrar) {
      console.log('Leyendo init.sql...');
      const sqlPath = path.join(process.cwd(), 'init.sql');
      const sql = fs.readFileSync(sqlPath, 'utf8');

      console.log('Ejecutando script SQL en la base de datos...');
      await pool.query(sql);
    }

    // RNF-08 / RNF-14: columnas y tablas de seguridad
    await runMigrations(pool);

    console.log(soloMigrar ? '¡Migraciones aplicadas con éxito!' : '¡Estructura de la base de datos inicializada con éxito!');
  } catch (error: any) {
    console.error('Error al inicializar la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runInit();
