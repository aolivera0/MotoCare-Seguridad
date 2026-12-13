import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { verificarTurnstile } from '../utils/turnstile';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const turnstileOk = await verificarTurnstile(
      req.body.turnstileToken ?? req.body['cf-turnstile-response'],
      req.ip
    );
    if (!turnstileOk) {
      res.status(400).json({ status: 'error', message: 'Verificación anti-bot fallida.' });
      return;
    }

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
    const turnstileOk = await verificarTurnstile(
      req.body.turnstileToken ?? req.body['cf-turnstile-response'],
      req.ip
    );
    if (!turnstileOk) {
      res.status(400).json({ status: 'error', message: 'Verificación anti-bot fallida.' });
      return;
    }

    const result = await AuthService.login(req.body);
    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: result
    });
  } catch (error: any) {
    let status = 401;
    if (error.message === AuthService.CUENTA_BLOQUEADA) {
      status = 423; // Locked
    } else if (error.message.includes('suspendida')) {
      status = 403;
    }
    res.status(status).json({ status: 'error', message: error.message });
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