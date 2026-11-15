export interface CatalogoMoto {
  id_catalogo_moto: number;
  marca: string;
  modelo: string;
  anio: number; 
  [key: string]: any; 
}

export interface MotoUsuario extends CatalogoMoto {
  id_moto_usuario: number;
  cilindraje: number;
  kilometraje_actual: number;
  updated_at: string;
}

export interface Compatibilidad {
  id_producto: number;
  id_catalogo_moto: number;
  catalogo_moto: CatalogoMoto;
}

export interface Categoria {
  id_categoria: number;
  nombre: string;
}

export interface Producto {
  id_producto: number;
  id_vendedor?: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock?: number;
  imagen_url: string;
  estado_moderacion: string;
  categoria: Categoria;
  compatibilidad: Compatibilidad[];
  rating_promedio: number;
  cantidad_resenas: number;
}

export interface ApiResponse<T = any> {
  status: string;
  data: T;
  message?: string;
}

export interface Usuario {
  id_usuario: number;
  nombres: string;
  apellidos: string;
  correo: string;
  rol: string;
  estado: string;
  created_at: string;
}

export interface VentaDetalle {
  id_detalle: number;
  cantidad: number;
  precio_unitario: string;
  producto_nombre: string;
  producto_imagen: string;
}

export interface Venta {
  id_pedido: number;
  fecha_pedido: string;
  estado: string;
  direccion_envio: string;
  comprador: string;
  detalles: VentaDetalle[];
}

export interface CompraDetalle {
  id_detalle: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: string;
  producto_nombre: string;
  producto_imagen: string;
  vendedor: string;
}

export interface Compra {
  id_pedido: number;
  fecha_pedido: string;
  estado: string;
  direccion_envio: string;
  total_pago: string;
  detalles: CompraDetalle[];
}

export interface Resena {
  id_resena: number;
  calificacion: number;
  comentario: string;
  fecha_creacion: string;
  autor: string;
}
