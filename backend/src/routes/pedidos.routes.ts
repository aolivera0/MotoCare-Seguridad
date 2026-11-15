import { Router } from 'express';
import * as pedidosController from '../controllers/pedidos.controller';
import { verificarToken } from '../middlewares/auth.middleware';

const router = Router();

// Webhook de MercadoPago (público)
router.post('/webhook', pedidosController.webhookMercadoPago);

// Todas las rutas protegidas requieren autenticación
router.use(verificarToken);

// Crear pedido y generar link de pago
router.post('/', pedidosController.crearPedido);

// Obtener las ventas de un vendedor específico
router.get('/vendedor/mis-ventas', pedidosController.obtenerMisVentas);

// Obtener las compras de un comprador específico
router.get('/comprador/mis-compras', pedidosController.obtenerMisCompras);

// Obtener pedido específico
router.get('/:id', pedidosController.obtenerPedido);

export default router;