import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { validate } from '../middlewares/validate.middleware';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  segundoFactorSchema,
  activarMfaSchema,
  desactivarMfaSchema,
} from '../schemas/auth.schema';
import { autenticar, verificarToken } from '../middlewares/auth.middleware';

const router = Router();

// Rutas Públicas (Validamos el body usando Zod antes de que llegue al controlador)
router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);

// RNF-08 · Recuperación con tokens de un solo uso que expiran
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

// Ruta de ejemplo para validar que el token funciona (obtiene perfil)
router.get('/me', verificarToken, (req, res) => {
  res.json({ status: 'success', data: req.user });
});

// ---------------------------------------------------------------------------
// RNF-14 · Doble factor (TOTP)
// ---------------------------------------------------------------------------
// Paso 2 del login: SOLO acepta el token temporal 'mfa_verificar' (5 min).
router.post('/2fa/verificar', autenticar(['mfa_verificar']), validate(segundoFactorSchema), authController.verificarMfa);

// Enrolamiento: usuario con sesión, o Admin en su primer login (token 'mfa_configurar').
router.post('/2fa/configurar', autenticar(['sesion', 'mfa_configurar']), authController.configurarMfa);
router.post('/2fa/activar', autenticar(['sesion', 'mfa_configurar']), validate(activarMfaSchema), authController.activarMfa);

// Gestión desde "Seguridad de la cuenta" (requiere sesión completa).
router.get('/2fa/estado', verificarToken, authController.estadoMfa);
router.post('/2fa/desactivar', verificarToken, validate(desactivarMfaSchema), authController.desactivarMfa);
router.post('/2fa/codigos-respaldo', verificarToken, validate(activarMfaSchema), authController.regenerarCodigosRespaldo);

export default router;
