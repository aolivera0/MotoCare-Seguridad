import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { auditar } from '../services/auditoria.service';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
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
    const result = await AuthService.login(req.body);
    await auditar(req, { accion: 'LOGIN', resultado: 'EXITO', id_usuario: result.usuario.id_usuario, correo: result.usuario.correo });
    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: result
    });
  } catch (error: any) {
    // RNF-10: el correo se guarda también cuando falla, para detectar fuerza bruta. La contraseña, nunca.
    await auditar(req, { accion: 'LOGIN', resultado: 'FALLO', correo: req.body.correo, detalle: { motivo: error.message } });
    const status = error.message.includes('Suspendida') ? 403 : 401;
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
    // No se registra si el correo existe: el log tampoco debe servir para enumerar cuentas.
    await auditar(req, { accion: 'SOLICITUD_RECUPERACION', resultado: 'EXITO', correo: req.body.correo });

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
    const usuario = await AuthService.resetPassword(
      req.body.token,
      req.body.password
    );
    await auditar(req, {
      accion: 'CAMBIO_PASSWORD', resultado: 'EXITO', id_usuario: usuario.id_usuario, correo: usuario.correo, id_recurso: usuario.id_usuario,
    });

    res.status(200).json({
      status: "success",
      message: "Contraseña actualizada correctamente."
    });
  } catch (error: any) {
    await auditar(req, { accion: 'CAMBIO_PASSWORD', resultado: 'FALLO', detalle: { motivo: error.name } });
    next(error);
  }
};