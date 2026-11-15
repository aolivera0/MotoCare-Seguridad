import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function runInit() {
  try {
    console.log('Leyendo init.sql...');
    const sqlPath = path.join(process.cwd(), 'init.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    console.log('Ejecutando script SQL en la base de datos...');
    await pool.query(sql);

    console.log('¡Estructura de la base de datos inicializada con éxito!');
  } catch (error) {
    console.error('Error al inicializar la base de datos:', error);
  } finally {
    await pool.end();
  }
}

runInit();