import { Request, Response, NextFunction } from 'express';
import { ProductoService } from '../services/productos.service';
import { uploadImageToS3 } from '../config/s3.config';

export const crearProducto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1. Extraemos el ID del vendedor desde el Token JWT inyectado por el middleware
    const id_vendedor = req.user!.id_usuario; 
    let imagen_url = null;

    // 2. Si el usuario adjuntó una imagen, la subimos a Amazon S3
    if (req.file) {
      // Nota: Si en desarrollo no tienes las credenciales de AWS configuradas, 
      // esto lanzará un error que será atrapado por el NextFunction (Manejador global)
      imagen_url = await uploadImageToS3(req.file.buffer, req.file.originalname, req.file.mimetype);
    }

    // 3. Pasamos los datos validados por Zod (req.body) al servicio
    const nuevoProducto = await ProductoService.crearProducto(req.body, id_vendedor, imagen_url);

    res.status(201).json({
      status: 'success',
      message: 'Producto creado exitosamente. Está en espera de moderación.',
      data: nuevoProducto
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerMisProductos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id_vendedor = req.user!.id_usuario;
    const productos = await ProductoService.obtenerProductosPorVendedor(id_vendedor);
    res.status(200).json({ 
      status: 'success', 
      data: productos 
    });
  } catch (error) {
    next(error);
  }
};

export const actualizarImagenProducto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const id_vendedor = req.user!.id_usuario;

    if (!req.file) {
      return res.status(400).json({ message: 'No se adjuntó ninguna imagen' });
    }

    const imagen_url = await uploadImageToS3(req.file.buffer, req.file.originalname, req.file.mimetype);
    
    const productoActualizado = await ProductoService.actualizarImagen(Number(id), id_vendedor, imagen_url);

    res.status(200).json({
      status: 'success',
      message: 'Imagen actualizada exitosamente',
      data: productoActualizado
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerProductos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productos = await ProductoService.obtenerProductosPublicos();
    res.status(200).json({ 
      status: 'success', 
      data: productos 
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerProductosPendientes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productos = await ProductoService.obtenerProductosPendientes();
    res.status(200).json({
      status: 'success',
      data: productos
    });
  } catch (error) {
    next(error);
  }
};

export const aprobarProducto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const productoAprobado = await ProductoService.aprobarProducto(Number(id));
    res.status(200).json({
      status: 'success',
      message: 'Producto aprobado exitosamente',
      data: productoAprobado
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerCategorias = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const categorias = await ProductoService.obtenerCategorias();
    res.status(200).json({
      status: 'success',
      data: categorias
    });
  } catch (error) {
    next(error);
  }
};

export const eliminarProducto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const productoEliminado = await ProductoService.eliminarProducto(Number(id));
    res.status(200).json({
      status: 'success',
      message: 'Producto eliminado exitosamente',
      data: productoEliminado
    });
  } catch (error) {
    next(error);
  }
};