import { Router } from 'express';
import * as usuariosController from '../controllers/usuarios.controller';

const router = Router();

// TODO: Angel/Maicol - Definir las rutas de usuarios
router.get('/', usuariosController.obtenerUsuarios);

export default router;