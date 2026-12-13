import { db } from '../utils/db';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { RegisterInput, LoginInput } from '../schemas/auth.schema';
import { MailService } from "./mail.service";

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';
const JWT_EXPIRES_IN = '24h'; // 24 horas
const JWT_RESET_SECRET = process.env.JWT_RESET_SECRET || "fallback_reset_secret";

export class AuthService {
  // Bloqueo por fuerza bruta a nivel de cuenta.
  static readonly MAX_INTENTOS = 5;
  static readonly BLOQUEO_MS = 15 * 60 * 1000; // 15 minutos
  // Mensaje genérico idéntico para correo inexistente, password errónea y cuenta
  // bloqueada: no revela si el correo existe ni si la cuenta está bloqueada.
  static readonly CREDENCIALES_INVALIDAS = 'Credenciales incorrectas';

  static async register(data: RegisterInput) {
    const usuarioExistente = await db.query(
      'SELECT id_usuario FROM "Usuario" WHERE correo = $1',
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
      'SELECT * FROM "Usuario" WHERE correo = $1',
      [data.correo]
    );

    const usuario = result.rows[0];

    if (!usuario) {
      // No revelamos si el correo existe: mismo mensaje que una contraseña errónea.
      throw new Error(AuthService.CREDENCIALES_INVALIDAS);
    }

    if (usuario.estado === 'Suspendido') {
      throw new Error('Tu cuenta ha sido suspendida. Contacta a soporte.');
    }

    // Bloqueo por fuerza bruta: si la cuenta está bloqueada y el bloqueo sigue vigente,
    // seguir negando el acceso pero con el mismo status y cuerpo que un fallo normal,
    // para no revelar que el correo existe ni que la cuenta está bloqueada.
    if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
      throw new Error(AuthService.CREDENCIALES_INVALIDAS);
    }

    const passwordValida = await bcrypt.compare(data.password, usuario.password_hash);
    if (!passwordValida) {
      // Contraseña incorrecta: incrementar el contador y bloquear al alcanzar el umbral.
      const intentos = (usuario.intentos_fallidos ?? 0) + 1;
      if (intentos >= AuthService.MAX_INTENTOS) {
        const bloqueoHasta = new Date(Date.now() + AuthService.BLOQUEO_MS);
        await db.query(
          'UPDATE "Usuario" SET intentos_fallidos = 0, bloqueado_hasta = $1 WHERE id_usuario = $2',
          [bloqueoHasta, usuario.id_usuario]
        );
        throw new Error(AuthService.CREDENCIALES_INVALIDAS);
      }
      await db.query(
        'UPDATE "Usuario" SET intentos_fallidos = $1 WHERE id_usuario = $2',
        [intentos, usuario.id_usuario]
      );
      throw new Error(AuthService.CREDENCIALES_INVALIDAS);
    }

    // Login correcto: limpiar contador y bloqueo.
    if (usuario.intentos_fallidos !== 0 || usuario.bloqueado_hasta !== null) {
      await db.query(
        'UPDATE "Usuario" SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id_usuario = $1',
        [usuario.id_usuario]
      );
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
      `SELECT id_usuario, nombres, correo FROM "Usuario" WHERE correo = $1`,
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
  }
}
