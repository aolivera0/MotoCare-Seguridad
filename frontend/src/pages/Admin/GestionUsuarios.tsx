import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../../services/api';
import type {  Usuario  } from '../../types';

export default function GestionUsuarios() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const fetchUsuarios = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.get(`/admin/usuarios`);
      const data = response.data;
      
      setUsuarios(data.data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsuarios();
  }, []);

  const cambiarEstado = async (id: number, nuevoEstado: string) => {
    const confirmacion = window.confirm(
      nuevoEstado === 'Suspendido' 
        ? '¿Estás seguro de que deseas SUSPENDER este usuario? No podrá acceder a la plataforma.'
        : '¿Deseas REACTIVAR este usuario?'
    );
    if (!confirmacion) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.patch(`/admin/usuarios/${id}/estado`, { estado: nuevoEstado });
      
      setMensaje(response.data.message);
      setUsuarios(usuarios.map(u => u.id_usuario === id ? { ...u, estado: nuevoEstado } : u));
      setTimeout(() => setMensaje(''), 3000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-center py-10">Cargando usuarios...</div>;

  return (
    <div className="animate-fade-in-up">
      {mensaje && (
        <div className="bg-green-50 text-green-700 p-4 rounded-lg mb-6 border border-green-200">
          {mensaje}
        </div>
      )}
      
      <div className="bg-white rounded-xl shadow-sm border border-[var(--border-color)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-[var(--border-color)]">
                <th className="p-4 font-semibold text-gray-500 uppercase text-xs tracking-wider">Usuario</th>
                <th className="p-4 font-semibold text-gray-500 uppercase text-xs tracking-wider">Rol</th>
                <th className="p-4 font-semibold text-gray-500 uppercase text-xs tracking-wider">Fecha Registro</th>
                <th className="p-4 font-semibold text-gray-500 uppercase text-xs tracking-wider">Estado</th>
                <th className="p-4 font-semibold text-gray-500 uppercase text-xs tracking-wider text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {usuarios.map((u) => (
                <tr key={u.id_usuario} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-gray-900">{u.nombres} {u.apellidos}</span>
                      <span className="text-sm text-gray-500">{u.correo}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                      u.rol === 'Vendedor' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {u.rol}
                    </span>
                  </td>
                  <td className="p-4 text-sm text-gray-600">
                    {format(new Date(u.created_at), "d MMM yyyy", { locale: es })}
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${
                      u.estado === 'Activo' 
                        ? 'bg-green-50 text-green-700 border-green-200' 
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}>
                      {u.estado}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {u.estado === 'Activo' ? (
                      <button
                        onClick={() => cambiarEstado(u.id_usuario, 'Suspendido')}
                        className="text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                      >
                        Suspender
                      </button>
                    ) : (
                      <button
                        onClick={() => cambiarEstado(u.id_usuario, 'Activo')}
                        className="text-green-600 hover:text-green-800 bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                      >
                        Activar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {usuarios.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    No hay usuarios registrados en la plataforma.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
