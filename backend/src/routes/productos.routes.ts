import { Router } from 'express';
import * as productosController from '../controllers/productos.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';
import { uploadMiddleware } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { crearProductoSchema } from '../schemas/producto.schema';

const router = Router();

// ==========================================
// RUTAS PÚBLICAS (Catálogo)
// ==========================================
// Cualquier persona puede ver el catálogo (no requiere token)
router.get('/', productosController.obtenerProductos);
router.get('/categorias', productosController.obtenerCategorias);

// ==========================================
// RUTAS PROTEGIDAS (Solo Vendedores)
// ==========================================
/* 
  Flujo del middleware al crear un producto:
  1. verificarToken: ¿Está logueado?
  2. verificarRol: ¿Es un 'Vendedor' o un 'Admin'?
  3. uploadMiddleware: Intercepta la foto del "FormData" en memoria RAM.
  4. validate(schema): Verifica que el precio, stock, etc., sean correctos.
  5. Controller: Ejecuta la lógica final (S3 + Prisma).
*/
router.post(
  '/', 
  verificarToken, 
  verificarRol(['Vendedor', 'Admin']), 
  uploadMiddleware.single('imagen'), 
  validate(crearProductoSchema), 
  productosController.crearProducto
);

// ==========================================
// RUTAS DE ADMINISTRACIÓN Y VENDEDORES
// ==========================================
router.get(
  '/mis-productos',
  verificarToken,
  verificarRol(['Vendedor']),
  productosController.obtenerMisProductos
);

router.patch(
  '/:id/imagen',
  verificarToken,
  verificarRol(['Vendedor']),
  uploadMiddleware.single('imagen'),
  productosController.actualizarImagenProducto
);

router.get(
  '/pendientes',
  verificarToken,
  verificarRol(['Admin']),
  productosController.obtenerProductosPendientes
);

router.patch(
  '/:id/aprobar',
  verificarToken,
  verificarRol(['Admin']),
  productosController.aprobarProducto
);

router.delete(
  '/:id',
  verificarToken,
  verificarRol(['Admin', 'Vendedor']),
  productosController.eliminarProducto
);

export default router;