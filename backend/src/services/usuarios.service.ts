import { db } from '../utils/db';

// TODO: Angel/Maicol - Implementar lógica de negocio de usuarios
export const buscarTodosLosUsuarios = async () => {
  const result = await db.query('SELECT * FROM "Usuario"');
  return result.rows;
};
