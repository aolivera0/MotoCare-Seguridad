import { Router } from 'express';
import * as pedidosController from '../controllers/pedidos.controller';
import { verificarToken } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { crearPedidoSchema } from '../schemas/pedido.schema';
import { paramsId } from '../schemas/common.schema';

const router = Router();

// Webhook de MercadoPago (público)
router.post('/webhook', pedidosController.webhookMercadoPago);

// Todas las rutas protegidas requieren autenticación
router.use(verificarToken);

// Crear pedido y generar link de pago
router.post('/', validate(crearPedidoSchema), pedidosController.crearPedido);

// Obtener las ventas de un vendedor específico
router.get('/vendedor/mis-ventas', pedidosController.obtenerMisVentas);

// Obtener las compras de un comprador específico
router.get('/comprador/mis-compras', pedidosController.obtenerMisCompras);

// Obtener pedido específico
router.get('/:id', validate({ params: paramsId }), pedidosController.obtenerPedido);

export default router;