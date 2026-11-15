import { useState, useEffect } from 'react';
import api from '../../services/api';
import type {  Producto  } from '../../types';

export default function MisProductos() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMisProductos = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('No estás autenticado.');
      setLoading(false);
      return;
    }

    try {
      const response = await api.get(`/productos/mis-productos`);
      
      const data = response.data;
      
      
      setProductos(data.data || []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar tus productos.');
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async (idProducto: number) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este producto permanentemente?')) return;
    
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      await api.delete(`/productos/${idProducto}`);

      // Quitar de la lista local
      setProductos(productos.filter(p => p.id_producto !== idProducto));
    } catch (err: any) {
      alert(err.message || 'Error al eliminar el producto.');
    }
  };

  const handleUpdateImage = async (idProducto: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    // Toast simulado visual
    const originalImage = productos.find(p => p.id_producto === idProducto)?.imagen_url;
    setProductos(productos.map(p => p.id_producto === idProducto ? { ...p, imagen_url: 'https://via.placeholder.com/150?text=Subiendo...' } : p));

    try {
      const formData = new FormData();
      formData.append('imagen', file);

      const response = await api.patch(`/productos/${idProducto}/imagen`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      // Actualizar con la nueva URL real
      setProductos(productos.map(p => p.id_producto === idProducto ? { ...p, imagen_url: response.data.data.imagen_url } : p));
    } catch (err: any) {
      alert(err.message || 'Error al actualizar la imagen');
      // Revertir a la original en caso de error
      setProductos(productos.map(p => p.id_producto === idProducto ? { ...p, imagen_url: originalImage as string } : p));
    }
  };

  useEffect(() => {
    fetchMisProductos();
  }, []);

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 mt-16">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mis Productos</h1>
            <p className="text-gray-500 mt-2">Gestiona tu inventario y revisa el estado de aprobación.</p>
          </div>
          <a href="/vendedor/nuevo-producto" className="bg-[var(--accent-main)] text-white px-5 py-2.5 rounded-lg hover:bg-blue-800 transition shadow-sm font-medium">
            + Nuevo Producto
          </a>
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
        ) : productos.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[var(--border-color)] shadow-sm">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900">No tienes productos</h3>
            <p className="mt-1 text-gray-500">Comienza publicando tu primer repuesto o motocicleta.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-[var(--border-color)]">
                    <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Producto</th>
                    <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Precio</th>
                    <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Stock</th>
                    <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Estado</th>
                    <th className="p-4 text-xs font-semibold text-gray-600 uppercase tracking-wider text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {productos.map((producto) => (
                    <tr key={producto.id_producto} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-4">
                          <label className="relative cursor-pointer group">
                            <img 
                              src={producto.imagen_url || 'https://via.placeholder.com/150'} 
                              alt={producto.nombre} 
                              className={`w-16 h-16 rounded-lg object-cover border border-[var(--border-color)] transition-opacity ${producto.imagen_url?.includes('Subiendo') ? 'opacity-50' : 'group-hover:opacity-75'}`}
                            />
                            {!producto.imagen_url?.includes('Subiendo') && (
                              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 rounded-lg">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </div>
                            )}
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={(e) => handleUpdateImage(producto.id_producto, e)}
                            />
                          </label>
                          <div>
                            <p className="font-bold text-gray-900 line-clamp-1">{producto.nombre}</p>
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded mt-1 inline-block">
                              {producto.categoria?.nombre || 'General'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-medium text-[var(--accent-main)]">
                        {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(producto.precio))}
                      </td>
                      <td className="p-4 text-gray-700">
                        {producto.stock} uds
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                          producto.estado_moderacion === 'Aprobado' 
                            ? 'bg-green-50 text-green-700 border-green-200' 
                            : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                        }`}>
                          {producto.estado_moderacion === 'Aprobado' ? '✅ Aprobado' : '⏳ Pendiente'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleEliminar(producto.id_producto)}
                          className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded text-sm transition-colors"
                        >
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
      </div>
    </>
  );
}
