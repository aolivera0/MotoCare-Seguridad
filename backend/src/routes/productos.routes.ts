import { Router } from 'express';
import * as productosController from '../controllers/productos.controller';
import { verificarToken, verificarRol } from '../middlewares/auth.middleware';
import { uploadMiddleware, validarImagen } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { crearProductoSchema } from '../schemas/producto.schema';
import { paramsId } from '../schemas/common.schema';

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
  4. validarImagen: Comprueba por su contenido que sea una imagen real (RNF-07).
  5. validate(schema): Verifica que el precio, stock, etc., sean correctos.
  6. Controller: Ejecuta la lógica final (S3 + Prisma).
*/
router.post(
  '/',
  verificarToken,
  verificarRol(['Vendedor', 'Admin']),
  uploadMiddleware.single('imagen'),
  validarImagen,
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
  validate({ params: paramsId }),
  uploadMiddleware.single('imagen'),
  validarImagen,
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
  validate({ params: paramsId }),
  productosController.aprobarProducto
);

router.delete(
  '/:id',
  verificarToken,
  verificarRol(['Admin', 'Vendedor']),
  validate({ params: paramsId }),
  productosController.eliminarProducto
);

export default router;