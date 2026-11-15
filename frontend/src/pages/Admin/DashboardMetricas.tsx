import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function MetricasAdmin() {
  const [metricas, setMetricas] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetricas = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.get(`/admin/metricas`);
      setMetricas(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetricas();
  }, []);

  if (loading || !metricas) return null;

  // Calculamos los totales
  const totalUsuarios = metricas.usuarios.reduce((acc: number, curr: any) => acc + parseInt(curr.total), 0);
  const totalCompradores = metricas.usuarios.find((u: any) => u.rol === 'Comprador')?.total || 0;
  const totalVendedores = metricas.usuarios.find((u: any) => u.rol === 'Vendedor')?.total || 0;
  
  const productosAprobados = metricas.inventario.find((i: any) => i.estado_moderacion === 'Aprobado')?.total_productos || 0;
  const ingresos = metricas.finanzas.ingresos_totales || 0;
  const pedidos = metricas.finanzas.total_pedidos || 0;

  return (
    <div className="mb-10 grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Tarjeta de Usuarios */}
      <div className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Usuarios Activos</p>
            <h3 className="text-3xl font-bold text-gray-900 mt-2">{totalUsuarios}</h3>
          </div>
          <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
        </div>
        <div className="mt-4 flex items-center text-sm text-gray-500">
          <span className="font-medium text-gray-800">{totalCompradores} Compradores</span>
          <span className="mx-2">•</span>
          <span className="font-medium text-gray-800">{totalVendedores} Vendedores</span>
        </div>
      </div>

      {/* Tarjeta de Finanzas */}
      <div className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Volumen Transaccional</p>
            <h3 className="text-3xl font-bold text-[var(--accent-main)] mt-2">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(ingresos))}</h3>
          </div>
          <div className="p-3 bg-green-50 rounded-lg text-green-600">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <div className="mt-4 flex items-center text-sm text-gray-500">
          A través de <span className="font-medium text-gray-800 ml-1">{pedidos} pedidos</span> procesados
        </div>
      </div>

      {/* Tarjeta de Inventario */}
      <div className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Inventario Global</p>
            <h3 className="text-3xl font-bold text-gray-900 mt-2">{productosAprobados}</h3>
          </div>
          <div className="p-3 bg-orange-50 rounded-lg text-orange-600">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
        </div>
        <div className="mt-4 flex items-center text-sm text-gray-500">
          Productos listados en el catálogo público
        </div>
      </div>
    </div>
  );
}
