import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../utils/db'; // Añadido para verificar estado en DB
import { config } from '../config/env'; // RNF-01: secretos validados, sin 'fallback_secret'
import { auditar } from '../services/auditoria.service';

/**
 * Tipos de token que emite el backend:
 *  - 'sesion'          → JWT normal de 24 h (firmado con JWT_SECRET).
 *  - 'mfa_verificar'   → RNF-14: token temporal de 5 min tras validar la contraseña
 *                        de un usuario con 2FA activo. SOLO sirve para enviar el código.
 *  - 'mfa_configurar'  → RNF-14: token temporal de 5 min para un rol con 2FA
 *                        obligatorio (Admin) que aún no lo ha configurado.
 * Los dos temporales se firman con JWT_MFA_SECRET (otra clave): aunque alguien
 * intente usarlos contra /api/admin, la verificación con JWT_SECRET falla.
 */
export type TipoToken = 'sesion' | 'mfa_verificar' | 'mfa_configurar';

// Extendemos la interfaz de Request para poder inyectar el usuario validado
declare global {
  namespace Express {
    interface Request {
      user?: {
        id_usuario: number;
        rol: string;
      };
      /** Tipo de token con el que se autenticó la petición (RNF-14). */
      tipoToken?: TipoToken;
    }
  }
}

interface PayloadToken {
  id_usuario: number;
  rol: string;
  /** token_version del usuario al emitir el token (RNF-08). */
  tv: number;
  typ: TipoToken;
}

/** Intenta verificar el JWT con la clave que corresponde a cada tipo permitido. */
const decodificar = (token: string, tipos: TipoToken[]): PayloadToken | null => {
  const intentos: Array<[string, TipoToken[]]> = [
    [config.JWT_SECRET, tipos.filter((t) => t === 'sesion')],
    [config.JWT_MFA_SECRET, tipos.filter((t) => t !== 'sesion')],
  ];
  for (const [secreto, aceptados] of intentos) {
    if (aceptados.length === 0) continue;
    try {
      // algorithms fijo: rechaza 'none' y la confusión de algoritmos (CP-32).
      const p = jwt.verify(token, secreto, { algorithms: ['HS256'] }) as Partial<PayloadToken>;
      if (typeof p.id_usuario === 'number' && typeof p.tv === 'number' && p.typ && aceptados.includes(p.typ)) {
        return p as PayloadToken;
      }
    } catch {
      /* firma inválida, expirado o mal formado: se prueba la siguiente clave */
    }
  }
  return null;
};

/**
 * Fábrica de middleware de autenticación.
 * Verifica firma, expiración, tipo de token, estado de la cuenta y que
 * token_version coincida con la BD (si el usuario cambió su contraseña después
 * de emitir el token, el token queda revocado → 401).
 */
export const autenticar = (tipos: TipoToken[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ status: 'error', message: 'No se proporcionó un token de acceso' });
    }

    const token = authHeader.slice('Bearer '.length);
    const decoded = decodificar(token, tipos);
    if (!decoded) {
      // RNF-03: no se escribe el token en los logs (antes se imprimía completo).
      // RNF-10: se registra el intento, nunca el token.
      await auditar(req, { accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO', detalle: { motivo: 'firma inválida, vencido o de otro tipo' } });
      return res.status(401).json({ status: 'error', message: 'Token inválido o expirado' });
    }

    try {
      // Novedad: Verificar que el usuario no haya sido suspendido por un Admin
      const result = await db.query(
        'SELECT estado, rol, token_version FROM "Usuario" WHERE id_usuario = $1',
        [decoded.id_usuario]
      );

      if (result.rows.length === 0) {
        // RNF-10: token bien firmado de un usuario que ya no existe
        await auditar(req, { accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO', id_usuario: decoded.id_usuario, detalle: { motivo: 'usuario inexistente' } });
        return res.status(401).json({ status: 'error', message: 'Usuario no existe' });
      }

      const usuario = result.rows[0];
      if (usuario.estado === 'Suspendido') {
        await auditar(req, { accion: 'ACCESO_DENEGADO', resultado: 'DENEGADO', id_usuario: decoded.id_usuario, detalle: { motivo: 'cuenta suspendida' } });
        return res.status(403).json({ status: 'error', message: 'Tu cuenta ha sido suspendida. Contacta a soporte.' });
      }

      // RNF-08: revocación de sesiones tras restablecer la contraseña.
      if (usuario.token_version !== decoded.tv) {
        await auditar(req, { accion: 'TOKEN_INVALIDO', resultado: 'DENEGADO', id_usuario: decoded.id_usuario, detalle: { motivo: 'sesión revocada' } });
        return res.status(401).json({ status: 'error', message: 'La sesión ya no es válida. Inicia sesión de nuevo.' });
      }

      // El rol se toma de la BD (fuente de verdad), no del token.
      req.user = { id_usuario: decoded.id_usuario, rol: usuario.rol };
      req.tipoToken = decoded.typ;
      next();
    } catch (error) {
      next(error);
    }
  };

/** Middleware histórico: solo acepta tokens de sesión completos. */
export const verificarToken = autenticar(['sesion']);

// Factory function para verificar roles específicos
export const verificarRol = (rolesPermitidos: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'No autenticado' });
    }

    if (!rolesPermitidos.includes(req.user.rol)) {
      await auditar(req, {
        accion: 'ACCESO_DENEGADO',
        resultado: 'DENEGADO',
        detalle: { rol: req.user.rol, rolesPermitidos },
      });
      return res.status(403).json({ 
        status: 'error', 
        message: 'No tienes los permisos necesarios para realizar esta acción' 
      });
    }

    next();
  };
};
