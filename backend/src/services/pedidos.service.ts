import { db } from '../utils/db';
import MercadoPagoConfig, { Preference, Payment } from 'mercadopago';
import { config } from '../config/env'; // RNF-01

const mercadoPagoConfig = new MercadoPagoConfig({
  // RNF-01: sin token por defecto embebido. Vacío => modo simulación (ver generarPreferenciaPago)
  accessToken: config.MP_ACCESS_TOKEN ?? ''
});

const preferenceClient = new Preference(mercadoPagoConfig);
const paymentClient = new Payment(mercadoPagoConfig);

// Interfaz para el detalle del pedido
interface DetallePedidoInput {
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
}

// Interfaz para crear pedido
interface CrearPedidoInput {
  id_comprador: number;
  direccion_envio: string;
  detalles: DetallePedidoInput[];
}

export const verificarPago = async (paymentId: number) => {
  // Consultar el pago en Mercado Pago
  const payment = await paymentClient.get({
    id: paymentId,
  });

  console.log("Pago recibido:", payment);

  // Si el pago no fue aprobado no hacemos nada
  if (payment.status !== "approved") {
    return payment;
  }

  // Obtener la referencia externa
  const referencia = payment.external_reference;

  if (!referencia) {
    throw new Error("El pago no tiene external_reference");
  }

  // referencia = pedido_15
  const pedidoId = Number(
    referencia.replace("pedido_", "")
  );

  // Actualizar el estado del pedido
  await db.query(
    `
    UPDATE "Pedido"
    SET estado='Pagado'
    WHERE id_pedido=$1
    `,
    [pedidoId]
  );

  console.log(`Pedido ${pedidoId} marcado como Pagado`);

  return payment;
};
/**
 * 1. CREAR PEDIDO - Lógica transaccional
 * - Valida stock
 * - Inserta pedido
 * - Inserta detalles (precios congelados)
 * - RESTA stock de productos
 */
export const crearPedido = async (datos: CrearPedidoInput) => {
  const { id_comprador, direccion_envio, detalles } = datos;
  
  // Iniciar cliente de PostgreSQL para transacción
  const client = await db.connect();
  
  try {
    // Iniciar transacción
    await client.query('BEGIN');
    
    // 1. Validar stock de todos los productos
    for (const detalle of detalles) {
      const stockQuery = await client.query(
        'SELECT stock FROM "Producto" WHERE id_producto = $1',
        [detalle.id_producto]
      );
      
      if (stockQuery.rows.length === 0) {
        throw new Error(`Producto con ID ${detalle.id_producto} no existe`);
      }
      
      const stockActual = stockQuery.rows[0].stock;
      if (stockActual < detalle.cantidad) {
        throw new Error(`Stock insuficiente para producto ID ${detalle.id_producto}. Disponible: ${stockActual}`);
      }
    }
    
    // 2. Calcular total del pedido
    const total = detalles.reduce((sum, d) => sum + (d.precio_unitario * d.cantidad), 0);
    
    // 3. Insertar pedido
    const pedidoResult = await client.query(
      `INSERT INTO "Pedido" 
       (id_comprador, estado, direccion_envio, total_pago) 
       VALUES ($1, 'Pendiente', $2, $3) 
       RETURNING *`,
      [id_comprador, direccion_envio, total]
    );
    
    const pedido = pedidoResult.rows[0];
    
    // 4. Insertar detalles del pedido (con precios congelados)
    for (const detalle of detalles) {
      await client.query(
        `INSERT INTO "DetallePedido" 
         (id_pedido, id_producto, cantidad, precio_unitario) 
         VALUES ($1, $2, $3, $4)`,
        [pedido.id_pedido, detalle.id_producto, detalle.cantidad, detalle.precio_unitario]
      );
      
      // 5. RESTAR stock del producto
      await client.query(
        `UPDATE "Producto" 
         SET stock = stock - $1 
         WHERE id_producto = $2`,
        [detalle.cantidad, detalle.id_producto]
      );
    }
    
    // Confirmar transacción
    await client.query('COMMIT');
    
    return pedido;
    
  } catch (error) {
    // Revertir transacción en caso de error
    await client.query('ROLLBACK');
    throw error;
  } finally {
    // Liberar cliente
    client.release();
  }
};

/**
 * 2. GENERAR PREFERENCIA DE MERCADOPAGO
 * - Crea el link de pago o Preference ID
 */
export const generarPreferenciaPago = async (pedidoId: number, idComprador: number, detalles: DetallePedidoInput[]) => {
  try {
    // Si no tenemos token de MercadoPago real (modo demo/prueba)
    if (!config.MP_ACCESS_TOKEN) {
      console.log('Modo Demo: Simulando Preferencia de MercadoPago...');
      return {
        id: `mock_preference_${pedidoId}`,
        // Esto redirigirá de una vez como si hubiera pagado exitosamente
        init_point: `${config.FRONTEND_URL}/catalogo?pago=exitoso`
      };
    }

    // Obtener nombres de productos
    const productosInfo = await Promise.all(
      detalles.map(async (d) => {
        const result = await db.query(
          'SELECT nombre FROM "Producto" WHERE id_producto = $1',
          [d.id_producto]
        );
        return {
          ...d,
          nombre: result.rows[0]?.nombre || `Producto ${d.id_producto}`
        };
      })
    );
    
    // Construir items para MercadoPago
    const mpItems = productosInfo.map(item => ({
      id: item.id_producto.toString(),
      title: item.nombre,
      quantity: item.cantidad,
      unit_price: parseFloat(item.precio_unitario.toString()),
      currency_id: 'COP'
    }));
    
    // Obtener correo del comprador para referencia externa
    const usuario = await db.query(
      'SELECT correo FROM "Usuario" WHERE id_usuario = $1',
      [idComprador]
    );

    const correo = usuario.rows[0].correo;
    const preference = {
      items: mpItems,
      external_reference: `pedido_${pedidoId}`,
      back_urls: {
        success: 'http://localhost:5173/comprador/mis-compras',
        failure: 'http://localhost:5173/catalogo',
        pending: 'http://localhost:5173/catalogo'
      },
      payer: {
        email: "TESTUSER6413758928271101664",
      }
    };
    
    const response = await preferenceClient.create({ body: preference });
    console.log(JSON.stringify(response, null, 2));
    return response;
    
  } catch (error) {
    console.error('Error generando preferencia MP:', error);
    throw new Error('Error al generar la preferencia de pago');
  }
};

/**
 * 3. OBTENER PEDIDO POR ID
 */
export const obtenerPedido = async (id_pedido: number) => {
  const pedidoResult = await db.query(
    'SELECT * FROM "Pedido" WHERE id_pedido = $1',
    [id_pedido]
  );
  
  if (pedidoResult.rows.length === 0) {
    throw new Error('Pedido no encontrado');
  }
  
  const pedido = pedidoResult.rows[0];
  
  const detallesResult = await db.query(
    `SELECT dp.*, p.nombre as producto_nombre 
     FROM "DetallePedido" dp
     JOIN "Producto" p ON dp.id_producto = p.id_producto
     WHERE dp.id_pedido = $1`,
    [id_pedido]
  );
  
  pedido.detalles = detallesResult.rows;
  
  return pedido;
};

/**
 * 4. OBTENER VENTAS DE UN VENDEDOR (Backend - Mis Ventas)
 */
export const obtenerVentasVendedor = async (id_vendedor: number) => {
  const query = `
    SELECT 
      p.id_pedido,
      p.fecha_pedido,
      p.estado,
      p.direccion_envio,
      u.nombres as comprador_nombres,
      u.apellidos as comprador_apellidos,
      dp.id_detalle,
      dp.cantidad,
      dp.precio_unitario,
      prod.nombre as producto_nombre,
      prod.imagen_url as producto_imagen
    FROM "Pedido" p
    JOIN "Usuario" u ON p.id_comprador = u.id_usuario
    JOIN "DetallePedido" dp ON p.id_pedido = dp.id_pedido
    JOIN "Producto" prod ON dp.id_producto = prod.id_producto
    WHERE prod.id_vendedor = $1
    ORDER BY p.fecha_pedido DESC
  `;
  
  const result = await db.query(query, [id_vendedor]);
  return result.rows;
};

/**
 * 5. OBTENER COMPRAS DE UN COMPRADOR (Backend - Mis Compras)
 */
export const obtenerComprasComprador = async (id_comprador: number) => {
  const query = `
    SELECT 
      p.id_pedido,
      p.fecha_pedido,
      p.estado,
      p.direccion_envio,
      p.total_pago,
      dp.id_detalle,
      dp.id_producto,
      dp.cantidad,
      dp.precio_unitario,
      prod.nombre as producto_nombre,
      prod.imagen_url as producto_imagen,
      v.nombres as vendedor_nombres,
      v.apellidos as vendedor_apellidos
    FROM "Pedido" p
    JOIN "DetallePedido" dp ON p.id_pedido = dp.id_pedido
    JOIN "Producto" prod ON dp.id_producto = prod.id_producto
    JOIN "Usuario" v ON prod.id_vendedor = v.id_usuario
    WHERE p.id_comprador = $1
    ORDER BY p.fecha_pedido DESC
  `;
  
  const result = await db.query(query, [id_comprador]);
  return result.rows;
};

export default {
  crearPedido,
  generarPreferenciaPago,
  obtenerPedido,
  obtenerVentasVendedor,
  obtenerComprasComprador
};