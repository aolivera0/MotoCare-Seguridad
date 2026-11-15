import { Router } from 'express';
import * as resenasController from '../controllers/resenas.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';

const router = Router({ mergeParams: true });

// Obtener las reseñas de un producto es público
router.get('/', resenasController.obtenerResenas);

// Solo compradores logueados pueden dejar reseña
router.post('/', verificarToken, verificarRol(['Comprador']), resenasController.agregarResena);

export default router;
