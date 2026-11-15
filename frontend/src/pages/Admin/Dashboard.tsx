import { useState, useEffect } from 'react';
import MetricasAdmin from './DashboardMetricas';
import GestionUsuarios from './GestionUsuarios';
import api from '../../services/api';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<'pendientes' | 'usuarios'>('pendientes');
  const [productosPendientes, setProductosPendientes] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const fetchPendientes = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('No estás autenticado.');
      setCargando(false);
      return;
    }

    try {
      const response = await api.get(`/productos/pendientes`);

      const data = response.data;

      

      setProductosPendientes(data.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Ocurrió un error cargando productos pendientes.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    fetchPendientes();
  }, []);

  const handleAprobar = async (idProducto: number) => {
    setError('');
    setMensaje('');
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      await api.patch(`/productos/${idProducto}/aprobar`);
      

      setMensaje('Producto aprobado exitosamente.');
      setProductosPendientes(productosPendientes.filter(p => p.id_producto !== idProducto));
    } catch (err: any) {
      setError(err.message || 'Error al aprobar el producto.');
    }
  };

  const handleEliminar = async (idProducto: number) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este producto?')) return;
    
    setError('');
    setMensaje('');
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      await api.delete(`/productos/${idProducto}`);
      

      setMensaje('Producto eliminado exitosamente.');
      setProductosPendientes(productosPendientes.filter(p => p.id_producto !== idProducto));
    } catch (err: any) {
      setError(err.message || 'Error al eliminar el producto.');
    }
  };

  if (cargando) {
    return <div className="flex h-screen items-center justify-center text-xl text-[var(--text-dark)] font-medium tracking-wide opacity-0 animate-fade-in-up">Cargando productos pendientes...</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in-up text-[var(--text-dark)]">
      <div className="border-b border-[var(--border-color)] pb-6 mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--text-dark)] mb-2">Panel de Administración</h1>
        <p className="text-[var(--text-dark)] opacity-70 text-sm">Auditoría, métricas y moderación de la plataforma MOTO.CARE.</p>
      </div>

      <MetricasAdmin />

      {/* Tabs / Pestañas */}
      <div className="flex border-b border-[var(--border-color)] mb-6">
        <button
          onClick={() => setActiveTab('pendientes')}
          className={`py-2 px-6 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'pendientes'
              ? 'border-[var(--accent-main)] text-[var(--accent-main)]'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Moderación de Inventario
        </button>
        <button
          onClick={() => setActiveTab('usuarios')}
          className={`py-2 px-6 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'usuarios'
              ? 'border-[var(--accent-main)] text-[var(--accent-main)]'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Gestión de Usuarios
        </button>
      </div>

      {mensaje && (
        <div className="bg-[var(--card-bg)] text-[var(--accent-main)] p-4 rounded-xl text-sm border-l-4 border-[var(--accent-main)] shadow-sm font-medium animate-fade-in-up flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          {mensaje}
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-200 font-medium animate-fade-in-up">
          ⚠️ {error}
        </div>
      )}

      {activeTab === 'pendientes' && (
        <>
          {productosPendientes.length === 0 ? (
            <div className="bg-[var(--card-bg)] rounded-2xl shadow-sm border border-[var(--border-color)] p-16 text-center animate-fade-in-up">
              <div className="bg-[var(--page-bg)] w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-[var(--accent-main)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-[var(--text-dark)] mb-2">Todo está al día</h3>
              <p className="text-[var(--text-dark)] opacity-70 max-w-md mx-auto">No hay productos pendientes de moderación en este momento. El catálogo está actualizado.</p>
            </div>
          ) : (
            <div className="bg-[var(--card-bg)] rounded-2xl shadow-sm border border-[var(--border-color)] overflow-hidden animate-fade-in-up">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-[var(--border-color)]">
                      <th className="p-5 font-semibold text-[var(--text-dark)] opacity-80 uppercase text-xs tracking-wider w-1/3">Producto</th>
                      <th className="p-5 font-semibold text-[var(--text-dark)] opacity-80 uppercase text-xs tracking-wider">Detalles</th>
                      <th className="p-5 font-semibold text-[var(--text-dark)] opacity-80 uppercase text-xs tracking-wider text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {productosPendientes.map((producto) => (
                      <tr key={producto.id_producto} className="hover:bg-gray-50 transition-colors">
                        <td className="p-5">
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden border border-[var(--border-color)] bg-white">
                              <img 
                                src={producto.imagen_url || 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=200'} 
                                alt={producto.nombre}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-bold text-[var(--text-dark)] line-clamp-2 leading-snug">{producto.nombre}</p>
                              <span className="inline-block mt-1 bg-[var(--page-bg)] text-[var(--text-dark)] px-2 py-0.5 rounded text-[10px] border border-[var(--border-color)] uppercase tracking-widest font-semibold">
                                {producto.categoria?.nombre || 'General'}
                              </span>
                            </div>
                          </div>
                        </td>
                        
                        <td className="p-5">
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-4">
                              <span className="text-xs text-[var(--text-dark)] opacity-70 w-16">Vendedor</span>
                              <span className="font-semibold text-gray-800 text-sm">{producto.vendedor?.nombres} {producto.vendedor?.apellidos}</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-xs text-[var(--text-dark)] opacity-70 w-16">Precio</span>
                              <span className="font-bold text-[var(--accent-main)]">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(producto.precio))}</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-xs text-[var(--text-dark)] opacity-70 w-16">Stock</span>
                              <span className="font-semibold text-[var(--text-dark)]">{producto.stock} uds</span>
                            </div>
                            <div className="flex items-start gap-4 mt-1">
                              <span className="text-xs text-[var(--text-dark)] opacity-70 w-16 mt-1">Aplica a</span>
                              <div className="flex flex-wrap gap-1 flex-1">
                                {producto.compatibilidad && producto.compatibilidad.length > 0 ? (
                                  producto.compatibilidad.slice(0, 4).map((comp: any, idx: number) => (
                                    <span 
                                      key={idx} 
                                      className="bg-white border border-[var(--border-color)] text-[var(--text-dark)] text-[10px] px-2 py-0.5 rounded font-medium"
                                    >
                                      {comp.catalogo_moto?.modelo}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[var(--text-dark)] opacity-60 text-xs italic">Universal</span>
                                )}
                                {producto.compatibilidad && producto.compatibilidad.length > 4 && (
                                  <span className="text-[var(--text-dark)] opacity-60 text-[10px] py-0.5">+{producto.compatibilidad.length - 4} más</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        
                        <td className="p-5 text-center align-middle space-x-2">
                          <button
                            onClick={() => handleAprobar(producto.id_producto)}
                            className="bg-[var(--accent-main)] hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer inline-flex items-center gap-2 active:scale-95 text-sm"
                            title="Aprobar Producto"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                            Aprobar
                          </button>
                          <button
                            onClick={() => handleEliminar(producto.id_producto)}
                            className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2.5 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer inline-flex items-center gap-2 active:scale-95 text-sm"
                            title="Eliminar/Rechazar Producto"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'usuarios' && <GestionUsuarios />}
    </div>
  );
}
