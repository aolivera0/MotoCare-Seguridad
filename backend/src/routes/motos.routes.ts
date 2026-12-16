import { Router } from 'express';
import { MotosController } from '../controllers/motos.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { agregarMotoSchema } from '../schemas/varios.schema';
import { paramsId } from '../schemas/common.schema';

const router = Router();

// Catálogo de motos (Público o requiere token)
router.get('/catalogo', MotosController.obtenerCatalogo);

// Todas las rutas de motos (Garaje) requieren que el usuario esté logueado
router.use(verificarToken);

// Opcional: Solo permitir a los 'Compradores' (o a todos si así lo desean)
router.use(verificarRol(['Comprador']));

// Crear una nueva moto en el garaje
router.post('/', validate(agregarMotoSchema), MotosController.agregarMoto);

// Obtener todas las motos del usuario autenticado
router.get('/', MotosController.obtenerMotos);

// Eliminar una moto del garaje del usuario autenticado
router.delete('/:id', validate({ params: paramsId }), MotosController.eliminarMoto);

export default router;
