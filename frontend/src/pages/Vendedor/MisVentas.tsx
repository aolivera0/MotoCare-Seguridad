import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../../services/api';
import type { Venta } from '../../types';

export default function MisVentas() {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMisVentas = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.get(`/pedidos/vendedor/mis-ventas`);
      
      const data = response.data;
      
      
      setVentas(data.data || []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar tus ventas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMisVentas();
  }, []);

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 mt-16">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Mis Ventas</h1>
          <p className="text-gray-500 mt-2">Revisa los pedidos que los clientes han hecho de tus productos.</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--accent-main)]"></div>
          </div>
        ) : ventas.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[var(--border-color)] shadow-sm">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900">Aún no tienes ventas</h3>
            <p className="mt-1 text-gray-500">Pronto los compradores empezarán a adquirir tus repuestos.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {ventas.map((venta) => (
              <div key={venta.id_pedido} className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] overflow-hidden">
                {/* Header del pedido */}
                <div className="bg-gray-50 border-b border-[var(--border-color)] p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row justify-between gap-4">
                    <div className="flex flex-wrap gap-x-8 gap-y-4">
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Pedido realizado</p>
                        <p className="font-semibold text-gray-900">
                          {format(new Date(venta.fecha_pedido), "d 'de' MMMM, yyyy", { locale: es })}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Comprador</p>
                        <p className="font-semibold text-gray-900">{venta.comprador}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">ID Pedido</p>
                        <p className="font-semibold text-[var(--accent-main)]">#{venta.id_pedido}</p>
                      </div>
                    </div>
                    
                    <div className="sm:text-right">
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Estado de la venta</p>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border bg-blue-50 text-blue-700 border-blue-200">
                        {venta.estado === 'Pendiente' ? 'Pago Realizado - Enviar Producto' : venta.estado}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Detalles del pedido */}
                <div className="p-4 sm:p-6">
                  <h4 className="text-sm font-semibold text-gray-900 mb-4 border-b border-[var(--border-color)] pb-2">Artículos vendidos en este pedido:</h4>
                  
                  <div className="space-y-4">
                    {venta.detalles.map((detalle) => (
                      <div key={detalle.id_detalle} className="flex gap-4 items-center">
                        <img 
                          src={detalle.producto_imagen || 'https://via.placeholder.com/150'} 
                          alt={detalle.producto_nombre} 
                          className="w-16 h-16 rounded-lg object-cover border border-[var(--border-color)]"
                        />
                        <div className="flex-1">
                          <p className="font-bold text-gray-900">{detalle.producto_nombre}</p>
                          <p className="text-sm text-gray-500">Cantidad: {detalle.cantidad}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-[var(--accent-main)]">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(detalle.precio_unitario) * detalle.cantidad)}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 bg-[var(--page-bg)] p-4 rounded-lg">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Dirección de entrega del cliente</p>
                    <p className="text-gray-800 font-medium">{venta.direccion_envio}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
