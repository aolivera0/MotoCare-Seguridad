import React, { useState } from 'react';
import type { Producto } from '../types';
import ReviewSummary from "./ResenasResumen";
import ReviewModal from "./ResenasModal";
import { useCartStore } from '../store/useCartStore';
import { Check, ShoppingCart } from "lucide-react";

interface ProductoCardProps {
  producto: Producto;
  index?: number;
  esComprador: boolean;
  esAdmin: boolean;
  userId?: number | null;
  onEliminar?: (id: number) => void;
}

const ProductoCard: React.FC<ProductoCardProps> = ({
  producto,
  esComprador,
  esAdmin,
  userId,
  onEliminar
}) => {
  const addToCart = useCartStore((state) => state.addToCart);
  const [modalOpen, setModalOpen] = useState(false);
  const [agregado, setAgregado] = useState(false);

  const handleAddToCart = () => {
    addToCart({
      id: producto.id_producto,
      name: producto.nombre,
      price: Number(producto.precio),
      image_url: producto.imagen_url
    });
    setAgregado(true);
    setTimeout(() => setAgregado(false), 2000);
  };

  return (
    <article 
      className="soft-card flex flex-col overflow-hidden relative group h-full"
    >
      {/* Etiqueta Superior */}
      <div className="absolute top-4 right-4 bg-blue-50 text-[var(--accent-main)] border border-blue-100/50 text-[10px] font-bold px-3 py-1.5 rounded-full z-10 shadow-sm opacity-90 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all duration-300">
        {producto.categoria?.nombre || 'General'}
      </div>

      {/* Imagen del producto */}
      <div className="h-60 w-full bg-white relative overflow-hidden flex items-center justify-center p-6 border-b border-[var(--border-color)]">
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--page-bg)]/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-0 pointer-events-none"></div>
        <img
          src={producto.imagen_url || 'https://placehold.co/300/png'}
          alt={producto.nombre}
          className="w-full h-full object-contain relative z-10 group-hover:scale-105 transition-transform duration-700 ease-out mix-blend-multiply"
        />
      </div>

      {/* Contenido de la Tarjeta */}
      <div className="p-6 flex-1 flex flex-col justify-between gap-5 relative z-10 bg-white">
        <div>
          <h3 className="font-bold text-lg text-[var(--text-dark)] leading-tight mb-3 group-hover:text-[var(--accent-main)] transition-colors line-clamp-2">
            {producto.nombre}
          </h3>
          
          {/* Compatibilidad */}
          <div className="flex flex-wrap gap-1.5">
            {producto.compatibilidad?.slice(0, 3).map((comp) => (
              <span key={comp.id_catalogo_moto} className="text-[10px] font-semibold bg-[var(--page-bg)] text-[var(--text-muted)] px-2.5 py-1 rounded-md border border-[var(--border-color)]">
                {comp.catalogo_moto.modelo}
              </span>
            ))}
            {producto.compatibilidad && producto.compatibilidad.length > 3 && (
              <span className="text-[10px] font-semibold bg-[var(--page-bg)] text-[var(--text-muted)] px-2.5 py-1 rounded-md border border-[var(--border-color)]">
                +{producto.compatibilidad.length - 3}
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Precio final</span>
            <span className="text-xl font-bold text-[var(--text-dark)] tracking-tight">
              {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(producto.precio)).replace('COP', '').trim()}
            </span>
          </div>

          {esComprador && (
            <button
              onClick={handleAddToCart}
              className={`btn-shimmer w-full font-semibold py-3 px-4 rounded-xl transition-all duration-300 text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95 mb-3 ${
                agregado 
                ? 'bg-green-500 text-white shadow-green-500/20' 
                : 'bg-gradient-to-r from-slate-900 to-[var(--text-dark)] hover:from-[var(--accent-main)] hover:to-indigo-600 text-white shadow-slate-900/10'
              }`}
            >
              {agregado ? (
                <>
                  <Check size={18} /> ¡Añadido!
                </>
              ) : (
                <>
                  <ShoppingCart size={18} /> Añadir al carrito
                </>
              )}
            </button>
          )}
          
          {(esAdmin || userId === producto.id_vendedor) && onEliminar && (
              <button
                onClick={() => onEliminar(producto.id_producto)}
                className="w-full bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 font-semibold py-2.5 px-4 rounded-xl transition-all duration-300 text-sm flex items-center justify-center cursor-pointer active:scale-95 mb-2"
              >
                Eliminar
              </button>
          )}
        </div>
        
        {/* Seccion de reseñas en modo lectura para el catalogo */}
        <ReviewSummary
          rating={producto.rating_promedio}
          total={producto.cantidad_resenas}
          onClick={() => setModalOpen(true)}
        />
        <ReviewModal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            idProducto={producto.id_producto}
            nombreProducto={producto.nombre}
            rating={producto.rating_promedio}
            totalResenas={producto.cantidad_resenas}
        />

      </div>
    </article>
  );
};

export default ProductoCard;
