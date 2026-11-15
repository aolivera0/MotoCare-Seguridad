import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../services/api';
import type {  Resena  } from '../types';

export default function ResenasProducto({ idProducto, userRole, puedeResenar = false }: { idProducto: number, userRole: string | null, puedeResenar?: boolean }) {
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [loading, setLoading] = useState(true);
  const [estrellas, setEstrellas] = useState(5);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const fetchResenas = async () => {
    try {
      const response = await api.get(`/productos/${idProducto}/resenas`);
      setResenas(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResenas();
  }, [idProducto]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeResenar) return;
    
    setEnviando(true);
    setError('');
    setMensaje('');

    try {
      await api.post(`/productos/${idProducto}/resenas`, { calificacion: estrellas, comentario });

      setMensaje('¡Tu reseña ha sido guardada!');
      setComentario('');
      fetchResenas(); // Recargar reseñas
    } catch (err: any) {
      setError(err.message || 'Error al enviar la reseña');
    } finally {
      setEnviando(false);
    }
  };

  const promedio = resenas.length > 0 
    ? (resenas.reduce((acc, curr) => acc + curr.calificacion, 0) / resenas.length).toFixed(1)
    : '0';

  if (loading) return <div className="text-sm text-gray-500 py-4">Cargando reseñas...</div>;

  return (
    <div className="mt-8 pt-8 border-t border-[var(--border-color)]">
      <div className="flex items-center gap-4 mb-6">
        <h3 className="text-xl font-bold text-gray-900">Opiniones de compradores</h3>
        {resenas.length > 0 && (
          <div className="flex items-center gap-1 bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full text-sm font-bold border border-yellow-100">
            <span>⭐ {promedio}</span>
            <span className="opacity-60 font-medium">({resenas.length})</span>
          </div>
        )}
      </div>

      {/* Formulario de Reseña (Solo si es comprador y si la prop lo permite) */}
      {userRole === 'Comprador' && puedeResenar && (
        <form onSubmit={handleSubmit} className="bg-gray-50 p-6 rounded-xl border border-[var(--border-color)] mb-8">
          <h4 className="font-semibold text-gray-900 mb-3">Deja tu opinión sobre este repuesto</h4>
          
          {error && <div className="text-red-600 text-sm mb-3 bg-red-50 p-2 rounded">{error}</div>}
          {mensaje && <div className="text-green-600 text-sm mb-3 bg-green-50 p-2 rounded">{mensaje}</div>}
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Calificación</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setEstrellas(num)}
                  className={`text-2xl transition-transform ${estrellas >= num ? 'text-yellow-400 scale-110' : 'text-gray-300 hover:text-yellow-200'}`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Comentario (Opcional)</label>
            <textarea
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] outline-none"
              rows={3}
              placeholder="¿Qué te pareció el producto? ¿Era compatible con tu moto?"
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
            />
          </div>
          
          <button
            type="submit"
            disabled={enviando}
            className="bg-[var(--accent-main)] text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-800 transition disabled:opacity-50"
          >
            {enviando ? 'Enviando...' : 'Publicar reseña'}
          </button>
        </form>
      )}

      {/* Lista de Reseñas */}
      <div className="space-y-4">
        {resenas.length === 0 ? (
          <p className="text-gray-500 italic text-sm bg-gray-50 p-4 rounded-lg">Aún no hay opiniones para este producto.</p>
        ) : (
          resenas.map((resena) => (
            <div key={resena.id_resena} className="border-b border-[var(--border-color)] pb-4 last:border-0">
              <div className="flex items-center gap-2 mb-1">
                <div className="flex text-yellow-400 text-sm">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i}>{i < resena.calificacion ? '★' : '☆'}</span>
                  ))}
                </div>
                <span className="font-semibold text-gray-900 text-sm">{resena.autor}</span>
                <span className="text-xs text-gray-400 ml-auto">
                  {format(new Date(resena.fecha_creacion), "d MMM yyyy", { locale: es })}
                </span>
              </div>
              {resena.comentario && (
                <p className="text-gray-600 text-sm mt-2">{resena.comentario}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
