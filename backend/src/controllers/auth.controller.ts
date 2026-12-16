import { Request, Response, NextFunction } from 'express';
import { AuthService, CredencialesInvalidasError } from '../services/auth.service';
import { MfaService } from '../services/mfa.service';
import { HttpError } from '../utils/http-error';
import { auditar } from '../services/auditoria.service';
import { verificarTurnstile } from '../utils/turnstile';

/** RNF-10: motivo de un fallo para el registro de auditoría (el mensaje si es esperado, nunca datos del usuario). */
const motivo = (error: unknown) => {
  if (error instanceof CredencialesInvalidasError) return error.motivo; // al cliente le llega siempre el mismo 401
  return error instanceof HttpError ? error.message : 'error interno';
};

/**
 * RNF-01 · CAPTCHA: valida el token de Cloudflare Turnstile antes de tocar la base de datos.
 * Si falla, responde 400, lo registra en la auditoría y devuelve false.
 */
const superaCaptcha = async (req: Request, res: Response, accion: 'LOGIN' | 'REGISTRO' | 'SOLICITUD_RECUPERACION') => {
  if (await verificarTurnstile(req.body.turnstileToken, req.ip)) return true;
  await auditar(req, { accion, resultado: 'FALLO', correo: req.body.correo, detalle: { motivo: 'verificación anti-bot fallida' } });
  res.status(400).json({ status: 'error', message: 'Verificación anti-bot fallida.' });
  return false;
};

/** Si el error es esperado (HttpError) responde con su código; si no, lo delega al manejador global. */
const responderError = (error: unknown, res: Response, next: NextFunction) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ status: 'error', message: error.message });
  }
  next(error);
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!(await superaCaptcha(req, res, 'REGISTRO'))) return;
    const nuevoUsuario = await AuthService.register(req.body);
    await auditar(req, {
      accion: 'REGISTRO', resultado: 'EXITO', id_usuario: nuevoUsuario.id_usuario, correo: nuevoUsuario.correo,
      id_recurso: nuevoUsuario.id_usuario, detalle: { rol: nuevoUsuario.rol },
    });
    res.status(201).json({
      status: 'success',
      message: 'Usuario registrado exitosamente',
      data: nuevoUsuario
    });
  } catch (error: any) {
    // 23505: dos registros simultáneos con el mismo correo chocan con el índice único (RNF-07)
    if (error.message === 'El correo electrónico ya está registrado' || error.code === '23505') {
      await auditar(req, { accion: 'REGISTRO', resultado: 'FALLO', correo: req.body.correo, detalle: { motivo: 'correo ya registrado' } });
      res.status(409).json({ status: 'error', message: 'El correo electrónico ya está registrado' });
    } else {
      next(error);
    }
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!(await superaCaptcha(req, res, 'LOGIN'))) return;
    const result = await AuthService.login(req.body);
    // RNF-10: con 2FA, la contraseña correcta todavía no es una sesión; se registra en qué paso quedó.
    const sesion = 'usuario' in result
      ? 'emitida'
      : 'mfa_configuracion_requerida' in result ? 'pendiente: configurar 2FA' : 'pendiente: código 2FA';
    await auditar(req, {
      accion: 'LOGIN', resultado: 'EXITO', correo: req.body.correo,
      id_usuario: 'usuario' in result ? result.usuario.id_usuario : null, detalle: { sesion },
    });
    const message = 'mfa_token' in result
      ? 'Contraseña correcta. Se requiere verificación en dos pasos.'
      : 'Inicio de sesión exitoso';
    res.status(200).json({ status: 'success', message, data: result });
  } catch (error) {
    // RNF-10: el correo se guarda también cuando falla, para detectar fuerza bruta. La contraseña, nunca.
    await auditar(req, { accion: 'LOGIN', resultado: 'FALLO', correo: req.body.correo, detalle: { motivo: motivo(error) } });
    if (error instanceof CredencialesInvalidasError && error.motivo === 'bloqueo activado') {
      await auditar(req, {
        accion: 'CUENTA_BLOQUEADA', resultado: 'EXITO', correo: req.body.correo,
        detalle: { intentos: AuthService.MAX_INTENTOS, minutos: AuthService.MINUTOS_BLOQUEO },
      });
    }
    responderError(error, res, next);
  }
};

/** Mensaje ÚNICO de /forgot-password, exista o no el correo (RNF-08, CP-15). */
const MENSAJE_RECUPERACION =
  'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';

export const forgotPassword = async (req: Request, res: Response) => {
  // RNF-01: sin CAPTCHA, un bot podría usar este endpoint para enviar correos en masa a
  // cualquier dirección. El rechazo no depende del correo, así que no sirve para enumerar.
  if (!(await superaCaptcha(req, res, 'SOLICITUD_RECUPERACION'))) return;

  // RNF-08: la respuesta se envía de inmediato y es idéntica en código y cuerpo
  // para correos existentes e inexistentes. El trabajo (BD + envío del correo)
  // continúa en segundo plano, así el tiempo de respuesta tampoco delata si el
  // correo existe. Ya NO se devuelve preview_url (debilidad H-01).
  res.status(200).json({ status: 'success', message: MENSAJE_RECUPERACION });

  // RNF-10: no se registra si el correo existe; el log tampoco debe servir para enumerar cuentas.
  void auditar(req, { accion: 'SOLICITUD_RECUPERACION', resultado: 'EXITO', correo: req.body.correo });

  AuthService.forgotPassword(req.body.correo).catch((error) => {
    console.error('[AUTH] Error procesando solicitud de recuperación:', error?.message);
  });
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const usuario = await AuthService.resetPassword(req.body.token, req.body.password);
    await auditar(req, {
      accion: 'CAMBIO_PASSWORD', resultado: 'EXITO', id_usuario: usuario.id_usuario, correo: usuario.correo,
      id_recurso: usuario.id_usuario,
    });
    res.status(200).json({
      status: 'success',
      message: 'Contraseña actualizada correctamente. Inicia sesión de nuevo en todos tus dispositivos.'
    });
  } catch (error) {
    await auditar(req, { accion: 'CAMBIO_PASSWORD', resultado: 'FALLO', detalle: { motivo: motivo(error) } });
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
    await auditar(req, {
      accion: 'MFA_VERIFICACION', resultado: 'EXITO', correo: usuario.correo,
      detalle: { metodo: req.body.codigo_respaldo ? 'codigo de respaldo' : 'TOTP' },
    });
    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: { usuario: usuarioPublico, token: AuthService.emitirSesion(usuario) },
    });
  } catch (error) {
    await auditar(req, { accion: 'MFA_VERIFICACION', resultado: 'FALLO', detalle: { motivo: motivo(error) } });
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
    await auditar(req, { accion: 'MFA_ACTIVADO', resultado: 'EXITO', id_recurso: id_usuario });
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
    await auditar(req, { accion: 'MFA_ACTIVADO', resultado: 'FALLO', detalle: { motivo: motivo(error) } });
    responderError(error, res, next);
  }
};

export const desactivarMfa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { password, ...codigo } = req.body;
    await MfaService.desactivar(req.user!.id_usuario, req.user!.rol, password, codigo);
    await auditar(req, { accion: 'MFA_DESACTIVADO', resultado: 'EXITO', id_recurso: req.user!.id_usuario });
    res.json({ status: 'success', message: 'Verificación en dos pasos desactivada.' });
  } catch (error) {
    await auditar(req, { accion: 'MFA_DESACTIVADO', resultado: 'FALLO', detalle: { motivo: motivo(error) } });
    responderError(error, res, next);
  }
};

export const regenerarCodigosRespaldo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const codigos = await MfaService.regenerarCodigos(req.user!.id_usuario, req.body.codigo);
    await auditar(req, { accion: 'MFA_CODIGOS_REGENERADOS', resultado: 'EXITO', id_recurso: req.user!.id_usuario });
    res.json({
      status: 'success',
      message: 'Se generaron códigos nuevos; los anteriores ya no sirven.',
      data: { codigos_respaldo: codigos },
    });
  } catch (error) {
    await auditar(req, { accion: 'MFA_CODIGOS_REGENERADOS', resultado: 'FALLO', detalle: { motivo: motivo(error) } });
    responderError(error, res, next);
  }
};
