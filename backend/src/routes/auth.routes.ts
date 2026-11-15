import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { validate } from '../middlewares/validate.middleware';
import { loginSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema } from '../schemas/auth.schema';
import { verificarToken } from '../middlewares/auth.middleware';

const router = Router();

// Rutas Públicas (Validamos el body usando Zod antes de que llegue al controlador)
router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.post(
  '/forgot-password',
  validate(forgotPasswordSchema),
  authController.forgotPassword
);

router.post(
  '/reset-password',
  validate(resetPasswordSchema),
  authController.resetPassword
);

// Ruta de ejemplo para validar que el token funciona (obtiene perfil)
router.get('/me', verificarToken, (req, res) => {
  res.json({ status: 'success', data: req.user });
});

export default router;