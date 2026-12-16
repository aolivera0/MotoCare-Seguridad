import { Router } from 'express';
import * as resenasController from '../controllers/resenas.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { crearResenaSchema, resenaParamsSchema } from '../schemas/varios.schema';

const router = Router({ mergeParams: true });

// Obtener las reseñas de un producto es público
router.get('/', validate({ params: resenaParamsSchema }), resenasController.obtenerResenas);

// Solo compradores logueados pueden dejar reseña
router.post(
  '/',
  verificarToken,
  verificarRol(['Comprador']),
  validate({ params: resenaParamsSchema, body: crearResenaSchema }),
  resenasController.agregarResena
);

export default router;
