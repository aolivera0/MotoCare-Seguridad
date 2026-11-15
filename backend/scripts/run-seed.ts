import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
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