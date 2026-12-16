import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { cambiarEstadoUsuarioSchema, consultaAuditoriaSchema } from '../schemas/varios.schema';
import { paramsId } from '../schemas/common.schema';

const router = Router();

// Todas las rutas aquí son estrictamente para el Administrador
router.use(verificarToken, verificarRol(['Admin']));

// Panel de métricas globales
router.get('/metricas', adminController.obtenerDashboardData);

// Gestión de usuarios
router.get('/usuarios', adminController.obtenerUsuarios);
router.patch(
  '/usuarios/:id/estado',
  validate({ params: paramsId, body: cambiarEstadoUsuarioSchema }),
  adminController.cambiarEstadoUsuario
);

// RNF-10: monitor de seguridad (eventos en vivo) y verificación de integridad del registro
router.get('/auditoria', validate({ query: consultaAuditoriaSchema }), adminController.listarAuditoria);
router.get('/auditoria/verificar', adminController.verificarAuditoria);

export default router;
