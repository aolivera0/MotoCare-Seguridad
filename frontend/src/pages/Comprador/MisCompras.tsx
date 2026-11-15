import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Package, Clock, CheckCircle2, ChevronRight, AlertCircle, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';

import ResenasProducto from '../../components/ResenasProducto';
import api from '../../services/api';
import type { Compra } from '../../types';

export default function MisCompras() {
  const [compras, setCompras] = useState<Compra[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMisCompras = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.get(`/pedidos/comprador/mis-compras`);
      setCompras(response.data.data || []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar tus compras.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMisCompras();
  }, []);

  const getStatusIcon = (estado: string) => {
    if (estado === 'Pendiente') return <Clock className="w-4 h-4 text-amber-500" />;
    if (estado === 'Completado' || estado === 'Entregado') return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
    return <Package className="w-4 h-4 text-blue-500" />;
  };

  const getStatusColor = (estado: string) => {
    if (estado === 'Pendiente') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (estado === 'Completado' || estado === 'Entregado') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  return (
    <div className="max-w-[1200px] mx-auto py-10 animate-fade-in-up">
      <div className="mb-10 pb-6 border-b border-[var(--border-color)]">
        <h1 className="text-4xl md:text-5xl font-extrabold text-[var(--text-dark)] tracking-tight">Mis Compras</h1>
        <p className="text-[var(--text-muted)] mt-2 font-medium">Historial detallado y estado de tus pedidos.</p>
      </div>

      {error && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-red-50 border border-red-100 text-red-600 px-6 py-4 rounded-xl mb-8 flex items-center gap-3 font-medium">
          <AlertCircle className="w-5 h-5" />
          {error}
        </motion.div>
      )}

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-[var(--accent-main)]"></div>
        </div>
      ) : compras.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className="text-center py-24 soft-card border border-dashed border-slate-300"
        >
          <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShoppingBag className="h-10 w-10 text-slate-400" />
          </div>
          <h3 className="text-2xl font-bold text-[var(--text-dark)]">No has realizado pedidos</h3>
          <p className="mt-2 text-slate-500 font-medium max-w-md mx-auto">Explora nuestro catálogo premium y mejora el rendimiento de tu motocicleta hoy mismo.</p>
          <a href="/catalogo" className="mt-8 inline-flex items-center gap-2 bg-[var(--text-dark)] hover:bg-[var(--accent-main)] text-white px-8 py-3.5 rounded-full font-bold transition-all shadow-lg hover:shadow-xl active:scale-95">
            Explorar catálogo <ChevronRight className="w-4 h-4" />
          </a>
        </motion.div>
      ) : (
        <motion.div 
          initial="hidden" animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
          className="space-y-8"
        >
          {compras.map((compra) => (
            <motion.div 
              key={compra.id_pedido} 
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
              className="soft-card overflow-hidden group hover:shadow-xl transition-all duration-500 bg-white"
            >
              {/* Header del pedido */}
              <div className="bg-slate-50/80 border-b border-[var(--border-color)] p-6 md:p-8">
                <div className="flex flex-col md:flex-row justify-between gap-6 md:items-center">
                  <div className="flex flex-wrap gap-x-12 gap-y-6">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Fecha del pedido</p>
                      <p className="font-bold text-[var(--text-dark)] text-lg">
                        {format(new Date(compra.fecha_pedido), "d MMM, yyyy", { locale: es })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Total</p>
                      <p className="font-extrabold text-[var(--accent-main)] text-lg">
                        {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(compra.total_pago))}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">N° Pedido</p>
                      <p className="font-bold text-slate-600 font-mono text-lg">#{compra.id_pedido}</p>
                    </div>
                  </div>
                  
                  <div className="md:text-right flex flex-col md:items-end">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Estado de la entrega</p>
                    <div className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold border ${getStatusColor(compra.estado)}`}>
                      {getStatusIcon(compra.estado)}
                      {compra.estado === 'Pendiente' ? 'Preparando envío' : compra.estado}
                    </div>
                  </div>
                </div>
              </div>

              {/* Detalles del pedido */}
              <div className="p-6 md:p-8">
                <div className="space-y-6">
                  {compra.detalles.map((detalle: any) => (
                    <div key={detalle.id_detalle} className="flex flex-col sm:flex-row gap-6 p-4 rounded-2xl bg-white border border-slate-100 hover:border-slate-200 transition-colors shadow-sm">
                      <div className="h-28 w-28 bg-slate-50 rounded-xl flex-shrink-0 flex items-center justify-center p-3">
                        <img 
                          src={detalle.producto?.imagen_url || detalle.producto_imagen || 'https://placehold.co/200/png'} 
                          alt={detalle.producto?.nombre || detalle.producto_nombre} 
                          className="h-full w-full object-contain mix-blend-multiply"
                        />
                      </div>
                      
                      <div className="flex-1 flex flex-col justify-center">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h4 className="font-extrabold text-lg text-[var(--text-dark)] leading-tight mb-1">
                              {detalle.producto?.nombre || detalle.producto_nombre}
                            </h4>
                            <p className="text-xs font-medium text-slate-500">
                              Vendido por: <span className="text-[var(--text-dark)]">{detalle.producto?.vendedor?.nombres || detalle.vendedor}</span>
                            </p>
                          </div>
                          <div className="text-right ml-4">
                            <p className="font-extrabold text-[var(--text-dark)] text-lg">
                              {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(detalle.precio_unitario) * detalle.cantidad)}
                            </p>
                            <p className="text-xs font-bold text-slate-400 mt-1">Cant: {detalle.cantidad}</p>
                          </div>
                        </div>

                        {/* Mostrar sección de reseñas (siempre disponible para compras realizadas) */}
                        <div className="mt-4 pt-4 border-t border-slate-100">
                          <ResenasProducto idProducto={detalle.id_producto || 0} userRole="Comprador" puedeResenar={true} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 bg-slate-50 rounded-2xl p-5 flex items-start gap-4">
                  <div className="bg-white p-2 rounded-lg shadow-sm">
                    <Package className="w-5 h-5 text-[var(--accent-main)]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Dirección de Entrega</p>
                    <p className="text-[var(--text-dark)] text-sm font-semibold">{compra.direccion_envio}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
