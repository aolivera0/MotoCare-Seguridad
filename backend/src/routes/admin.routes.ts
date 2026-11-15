import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';

const router = Router();

// Todas las rutas aquí son estrictamente para el Administrador
router.use(verificarToken, verificarRol(['Admin']));

// Panel de métricas globales
router.get('/metricas', adminController.obtenerDashboardData);

// Gestión de usuarios
router.get('/usuarios', adminController.obtenerUsuarios);
router.patch('/usuarios/:id/estado', adminController.cambiarEstadoUsuario);

export default router;
