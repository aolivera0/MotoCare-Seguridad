import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { TurnstileService } from '../services/turnstile.service';

// Mensajes de error que devuelve TurnstileService y que deben mapearse a 400.
const CAPTCHA_ERRORS = ['CAPTCHA requerido', 'Verificación de CAPTCHA fallida'];

// Extrae el token de Turnstile del body aceptando ambos nombres de campo.
const extraerTokenCaptcha = (body: any): string | undefined =>
  body?.turnstileToken || body?.['cf-turnstile-response'];

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await TurnstileService.verify(extraerTokenCaptcha(req.body), req.ip);

    const nuevoUsuario = await AuthService.register(req.body);
    res.status(201).json({
      status: 'success',
      message: 'Usuario registrado exitosamente',
      data: nuevoUsuario
    });
  } catch (error: any) {
    if (CAPTCHA_ERRORS.includes(error.message)) {
      res.status(400).json({ status: 'error', message: error.message });
    } else if (error.message === 'El correo electrónico ya está registrado') {
      res.status(409).json({ status: 'error', message: error.message });
    } else {
      next(error);
    }
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await TurnstileService.verify(extraerTokenCaptcha(req.body), req.ip);

    const result = await AuthService.login(req.body);
    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: result
    });
  } catch (error: any) {
    if (CAPTCHA_ERRORS.includes(error.message)) {
      res.status(400).json({ status: 'error', message: error.message });
    } else {
      const status = error.message.includes('Suspendida') ? 403 : 401;
      res.status(status).json({ status: 'error', message: error.message });
    }
  }
};


export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const previewUrl = await AuthService.forgotPassword(req.body.correo);

    res.status(200).json({
      status: "success",
      message: "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
      preview_url: previewUrl // Enviamos la URL de prueba al frontend para que la puedas abrir fácilmente
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await AuthService.resetPassword(
      req.body.token,
      req.body.password
    );

    res.status(200).json({
      status: "success",
      message: "Contraseña actualizada correctamente."
    });
  } catch (error) {
    next(error);
  }
};