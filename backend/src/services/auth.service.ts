import { db } from '../utils/db';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { RegisterInput, LoginInput } from '../schemas/auth.schema';
import { MailService } from "./mail.service";

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';
const JWT_EXPIRES_IN = '24h'; // 24 horas
const JWT_RESET_SECRET = process.env.JWT_RESET_SECRET || "fallback_reset_secret";

export class AuthService {
  static async register(data: RegisterInput) {
    const usuarioExistente = await db.query(
      'SELECT id_usuario FROM "Usuario" WHERE lower(correo) = $1',
      [data.correo]
    );

    if (usuarioExistente.rows.length > 0) {
      throw new Error('El correo electrónico ya está registrado');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.password, salt);

    const estado = data.rol === 'Vendedor' ? 'Pendiente' : 'Activo';
    
    const result = await db.query(
      `INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING id_usuario, nombres, apellidos, correo, rol, estado, created_at`,
      [data.nombres, data.apellidos, data.correo, hashedPassword, data.rol, estado]
    );

    return result.rows[0];
  }

  static async login(data: LoginInput) {
    const result = await db.query(
      'SELECT * FROM "Usuario" WHERE lower(correo) = $1',
      [data.correo]
    );

    const usuario = result.rows[0];

    if (!usuario) {
      throw new Error('Credenciales incorrectas');
    }

    if (usuario.estado === 'Suspendido') {
      throw new Error('Tu cuenta ha sido suspendida. Contacta a soporte.');
    }

    if (usuario.estado === 'Suspendido') {
      throw new Error('Tu cuenta ha sido suspendida. Contacta a soporte.');
    }
    
    const passwordValida = await bcrypt.compare(data.password, usuario.password_hash);
    if (!passwordValida) {
      throw new Error('Credenciales incorrectas');
    }

    const token = jwt.sign(
      { id_usuario: usuario.id_usuario, rol: usuario.rol },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    const { password_hash, ...usuarioSinPassword } = usuario;
    
    return {
      usuario: usuarioSinPassword,
      token
    };
  }

  static async forgotPassword(correo: string) {
    const result = await db.query(
      `SELECT id_usuario, nombres, correo FROM "Usuario" WHERE lower(correo) = $1`,
      [correo]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const usuario = result.rows[0];

    const token = jwt.sign(
      {
        id_usuario: usuario.id_usuario,
        correo: usuario.correo,
      },
      JWT_RESET_SECRET,
      {
        expiresIn: "15m",
      }
    );

    const enlace = `${process.env.VITE_API_URL ? process.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5173'}/reset-password?token=${token}`;

    const urlPrueba = await MailService.enviarRecuperacionPassword(
      usuario.correo,
      usuario.nombres,
      enlace
    );
    
    return urlPrueba;
  }

  static async resetPassword(token: string, password: string) {
    const payload = jwt.verify(token, JWT_RESET_SECRET) as any;
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    await db.query(
      `UPDATE "Usuario" SET password_hash = $1 WHERE correo = $2`,
      [hash, payload.correo]
    );

    return { id_usuario: payload.id_usuario as number, correo: payload.correo as string };
  }
}
