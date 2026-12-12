import { Pool } from 'pg';
import { config } from '../config/env'; // RNF-01: DATABASE_URL validada (sin contraseña por defecto)

export const pool = new Pool({
  connectionString: config.DATABASE_URL,
});

pool.on('error', (err) => {
  // No se imprime la cadena de conexión (contiene la contraseña de la BD).
  console.error('Unexpected error on idle client:', err.message);
  process.exit(-1);
});

export const db = {
  query: (text: string, params?: any[]) => pool.query(text, params),
  connect: () => pool.connect(),
};
