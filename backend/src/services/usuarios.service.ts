import { db } from '../utils/db';

// TODO: Angel/Maicol - Implementar lógica de negocio de usuarios
// Seguridad: columnas explícitas. Un SELECT * devolvería password_hash y los
// secretos TOTP cifrados (RNF-14) a quien consuma este servicio.
export const buscarTodosLosUsuarios = async () => {
  const result = await db.query(
    'SELECT id_usuario, nombres, apellidos, correo, rol, estado, created_at FROM "Usuario"'
  );
  return result.rows;
};
