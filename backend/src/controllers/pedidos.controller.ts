import { Request, Response, NextFunction } from 'express';
import { auditar } from '../services/auditoria.service';
import * as pedidosService from '../services/pedidos.service';

// Extender Request para incluir usuario
interface AuthRequest extends Request {
  user?: {
    id_usuario: number;
    rol: string;
  };
}

/**
 * Crear un nuevo pedido y generar link de pago
 * POST /api/pedidos
 */
export const crearPedido = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id_usuario;
    if (!userId) {
      res.status(401).json({ message: 'No autorizado' });
      return;
    }

    const { direccion_envio, detalles } = req.body;

    // RNF-07: el body ya fue validado y normalizado por crearPedidoSchema
    // (validate.middleware), y precio_unitario se descartó si venía.

    // 1. Crear pedido (con transacción y resta de stock)
    const { pedido, detalles: detallesConPrecio } = await pedidosService.crearPedido({
      id_comprador: userId,
      direccion_envio,
      detalles
    });

    await auditar(req, {
      accion: 'PEDIDO_CREADO', resultado: 'EXITO', id_recurso: pedido.id_pedido,
      // Sin la dirección de envío: es un dato personal.
      detalle: { total: Number(pedido.total_pago), productos: detallesConPrecio.length },
    });

    // 2. Generar preferencia de pago en MercadoPago
    const preference = await pedidosService.generarPreferenciaPago(
      pedido.id_pedido, 
      userId,
      detallesConPrecio // precios de la BD, no del cliente
    );

    // 3. Responder con el link de pago
    res.status(201).json({
      success: true,
      pedido,
      preference_id: preference.id,
      init_point: preference.init_point  // Link de pago
    });

  } catch (error) {
    next(error);
  }
};

/**
 * Obtener pedido por ID
 * GET /api/pedidos/:id
 */
export const obtenerPedido = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id_usuario;
    const pedidoIdParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const pedidoId = parseInt(pedidoIdParam, 10);

    if (!userId) {
      res.status(401).json({ message: 'No autorizado' });
      return;
    }

    const pedido = await pedidosService.obtenerPedido(pedidoId);

    // Verificar permisos: solo el comprador puede ver su pedido
    if (pedido.id_comprador !== userId) {
      res.status(403).json({ message: 'No tienes permiso para ver este pedido' });
      return;
    }

    res.json({
      success: true,
      pedido
    });

  } catch (error) {
    next(error);
  }
};

/**
 * Webhook de MercadoPago (opcional)
 * POST /api/pedidos/webhook
 */
export const webhookMercadoPago = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const paymentId = Number(req.query["data.id"]);

    if (paymentId) {
      const pago = await pedidosService.verificarPago(paymentId);
      if (pago.status === 'approved') {
        await auditar(req, {
          accion: 'PAGO_CONFIRMADO', resultado: 'EXITO', id_recurso: pago.external_reference ?? null,
          detalle: { id_pago: paymentId, monto: pago.transaction_amount ?? null },
        });
      }
    }
    
    res.sendStatus(200);
  } catch (error) {
    next(error);
  }
};

/**
 * Obtener ventas de un vendedor
 * GET /api/pedidos/mis-ventas
 */
export const obtenerMisVentas = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id_usuario;
    if (!userId) {
      res.status(401).json({ message: 'No autorizado' });
      return;
    }

    const ventas = await pedidosService.obtenerVentasVendedor(userId);

    // Agrupar los detalles por pedido para no tener filas repetidas si compraron 2 productos distintos del mismo vendedor en el mismo carrito
    const ventasAgrupadas = ventas.reduce((acc: any[], current: any) => {
      const pedidoExistente = acc.find(p => p.id_pedido === current.id_pedido);
      const detalle = {
        id_detalle: current.id_detalle,
        cantidad: current.cantidad,
        precio_unitario: current.precio_unitario,
        producto_nombre: current.producto_nombre,
        producto_imagen: current.producto_imagen
      };

      if (pedidoExistente) {
        pedidoExistente.detalles.push(detalle);
      } else {
        acc.push({
          id_pedido: current.id_pedido,
          fecha_pedido: current.fecha_pedido,
          estado: current.estado,
          direccion_envio: current.direccion_envio,
          comprador: `${current.comprador_nombres} ${current.comprador_apellidos}`,
          detalles: [detalle]
        });
      }
      return acc;
    }, []);

    res.status(200).json({
      success: true,
      data: ventasAgrupadas
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Obtener compras de un comprador
 * GET /api/pedidos/mis-compras
 */
export const obtenerMisCompras = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id_usuario;
    if (!userId) {
      res.status(401).json({ message: 'No autorizado' });
      return;
    }

    const compras = await pedidosService.obtenerComprasComprador(userId);

    // Agrupar los detalles por pedido
    const comprasAgrupadas = compras.reduce((acc: any[], current: any) => {
      const pedidoExistente = acc.find(p => p.id_pedido === current.id_pedido);
      const detalle = {
        id_detalle: current.id_detalle,
        id_producto: current.id_producto,
        cantidad: current.cantidad,
        precio_unitario: current.precio_unitario,
        producto_nombre: current.producto_nombre,
        producto_imagen: current.producto_imagen,
        vendedor: `${current.vendedor_nombres} ${current.vendedor_apellidos}`
      };

      if (pedidoExistente) {
        pedidoExistente.detalles.push(detalle);
      } else {
        acc.push({
          id_pedido: current.id_pedido,
          fecha_pedido: current.fecha_pedido,
          estado: current.estado,
          direccion_envio: current.direccion_envio,
          total_pago: current.total_pago,
          detalles: [detalle]
        });
      }
      return acc;
    }, []);

    res.status(200).json({
      success: true,
      data: comprasAgrupadas
    });
  } catch (error) {
    next(error);
  }
};

export default {
  crearPedido,
  obtenerPedido,
  webhookMercadoPago,
  obtenerMisVentas,
  obtenerMisCompras
};