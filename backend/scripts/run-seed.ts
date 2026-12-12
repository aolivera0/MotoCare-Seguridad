import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { config } from '../src/config/env'; // RNF-01: misma validación que el servidor


const pool = new Pool({
  connectionString: config.DATABASE_URL,
});

async function runSeed() {
  try {
    console.log('Leyendo seed.sql...');
    const sqlPath = path.join(process.cwd(), 'seed.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    console.log('Ejecutando script SQL de llenado de datos (Seeding)...');
    await pool.query(sql);

    console.log('¡Datos iniciales cargados con éxito!');
  } catch (error) {
    console.error('Error al insertar los datos:', error);
  } finally {
    await pool.end();
  }
}

runSeed();