import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Star, X } from "lucide-react";
import api from "../services/api";
import type { Resena } from "../types";

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  idProducto: number;
  nombreProducto: string;
  rating: number;
  totalResenas: number;
}

export default function ReviewModal({
  open,
  onClose,
  idProducto,
  nombreProducto,
  rating,
  totalResenas,
}: ReviewModalProps) {
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const cargarResenas = async () => {
      setLoading(true);

      try {
        const response = await api.get(`/productos/${idProducto}/resenas`);
        setResenas(response.data.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    cargarResenas();
  }, [open, idProducto]);
  if (!open) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-9999 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden"
      >
        {/* Header */}
        <div className="border-b px-6 py-5 bg-gradient-to-r from-[var(--page-bg)] to-white">
          <div className="flex justify-between items-start">
            <div className="flex-1 pr-4">
              <h2 className="text-xl font-bold text-[var(--text-dark)]">
                {nombreProducto}
              </h2>

              <div className="flex items-center gap-3 mt-3">
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={18}
                      className={
                        i < Math.round(Number(rating))
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300"
                      }
                    />
                  ))}
                </div>

                <span className="font-semibold text-[var(--text-dark)]">
                  {Number(rating).toFixed(1)}
                </span>

                <span className="text-sm text-gray-500">
                  ({Number(totalResenas)}{" "}
                  {Number(totalResenas) === 1 ? "reseña" : "reseñas"})
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="rounded-full p-2 hover:bg-gray-200 transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Contenido */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {loading ? (
            <div className="text-center py-10">Cargando reseñas...</div>
          ) : resenas.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              Este producto aún no tiene reseñas.
            </div>
          ) : (
            <div className="space-y-5">
              {resenas.map((resena) => (
                <div key={resena.id_resena} className="border rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">{resena.autor}</span>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={15}
                          className={
                            i < resena.calificacion
                              ? "fill-yellow-400 text-yellow-400"
                              : "text-gray-300"
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm text-gray-600 mt-2">
                    {resena.comentario}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
