import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { MfaService } from '../services/mfa.service';
import { HttpError } from '../utils/http-error';

/** Si el error es esperado (HttpError) responde con su código; si no, lo delega al manejador global. */
const responderError = (error: unknown, res: Response, next: NextFunction) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ status: 'error', message: error.message });
  }
  next(error);
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const nuevoUsuario = await AuthService.register(req.body);
    res.status(201).json({
      status: 'success',
      message: 'Usuario registrado exitosamente',
      data: nuevoUsuario
    });
  } catch (error: any) {
    if (error.message === 'El correo electrónico ya está registrado') {
      res.status(409).json({ status: 'error', message: error.message });
    } else {
      next(error);
    }
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await AuthService.login(req.body);
    const message = 'mfa_token' in result
      ? 'Contraseña correcta. Se requiere verificación en dos pasos.'
      : 'Inicio de sesión exitoso';
    res.status(200).json({ status: 'success', message, data: result });
  } catch (error) {
    responderError(error, res, next);
  }
};

/** Mensaje ÚNICO de /forgot-password, exista o no el correo (RNF-08, CP-15). */
const MENSAJE_RECUPERACION =
  'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';

export const forgotPassword = async (req: Request, res: Response) => {
  // RNF-08: la respuesta se envía de inmediato y es idéntica en código y cuerpo
  // para correos existentes e inexistentes. El trabajo (BD + envío del correo)
  // continúa en segundo plano, así el tiempo de respuesta tampoco delata si el
  // correo existe. Ya NO se devuelve preview_url (debilidad H-01).
  res.status(200).json({ status: 'success', message: MENSAJE_RECUPERACION });

  AuthService.forgotPassword(req.body.correo).catch((error) => {
    console.error('[AUTH] Error procesando solicitud de recuperación:', error?.message);
  });
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AuthService.resetPassword(req.body.token, req.body.password);
    res.status(200).json({
      status: 'success',
      message: 'Contraseña actualizada correctamente. Inicia sesión de nuevo en todos tus dispositivos.'
    });
  } catch (error) {
    responderError(error, res, next);
  }
};

// ===========================================================================
// RNF-14 · Doble factor (TOTP)
// ===========================================================================

/** Paso 2 del login: recibe el token temporal + código y entrega la sesión completa. */
export const verificarMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id_usuario } = req.user!;
    await MfaService.verificar(id_usuario, req.body);
    const usuario = await AuthService.obtenerUsuarioPublico(id_usuario);
    const { token_version, ...usuarioPublico } = usuario;
    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: { usuario: usuarioPublico, token: AuthService.emitirSesion(usuario) },
    });
  } catch (error) {
    responderError(error, res, next);
  }
};

export const estadoMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ status: 'success', data: await MfaService.estado(req.user!.id_usuario, req.user!.rol) });
  } catch (error) {
    responderError(error, res, next);
  }
};

export const configurarMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ status: 'success', data: await MfaService.configurar(req.user!.id_usuario) });
  } catch (error) {
    responderError(error, res, next);
  }
};

/**
 * Activa el 2FA. Si la petición vino con el token temporal 'mfa_configurar'
 * (Admin obligado a enrolarse durante el login), además emite la sesión.
 */
export const activarMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id_usuario } = req.user!;
    const codigos = await MfaService.activar(id_usuario, req.body.codigo);
    const data: Record<string, unknown> = { codigos_respaldo: codigos };
    if (req.tipoToken === 'mfa_configurar') {
      const usuario = await AuthService.obtenerUsuarioPublico(id_usuario);
      const { token_version, ...usuarioPublico } = usuario;
      data.usuario = usuarioPublico;
      data.token = AuthService.emitirSesion(usuario);
    }
    res.json({
      status: 'success',
      message: 'Verificación en dos pasos activada. Guarda tus códigos de respaldo: no se volverán a mostrar.',
      data,
    });
  } catch (error) {
    responderError(error, res, next);
  }
};

export const desactivarMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { password, ...codigo } = req.body;
    await MfaService.desactivar(req.user!.id_usuario, req.user!.rol, password, codigo);
    res.json({ status: 'success', message: 'Verificación en dos pasos desactivada.' });
  } catch (error) {
    responderError(error, res, next);
  }
};

export const regenerarCodigosRespaldo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const codigos = await MfaService.regenerarCodigos(req.user!.id_usuario, req.body.codigo);
    res.json({
      status: 'success',
      message: 'Se generaron códigos nuevos; los anteriores ya no sirven.',
      data: { codigos_respaldo: codigos },
    });
  } catch (error) {
    responderError(error, res, next);
  }
};
