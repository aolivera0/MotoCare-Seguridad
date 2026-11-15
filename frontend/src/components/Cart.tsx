import { useCartStore } from '../store/useCartStore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';

export default function Cart() {
  const navigate = useNavigate();
  const { 
    cart, 
    isCartOpen, 
    toggleCart, 
    addToCart, 
    decreaseQuantity, 
    removeFromCart, 
    clearCart, 
    getTotal, 
    getTotalItems 
  } = useCartStore();

  if (!isCartOpen) {
    return null;
  }

  return createPortal(
    <AnimatePresence>
    {isCartOpen && (
      <>
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-md z-40"
          onClick={toggleCart}
        />

        <motion.div 
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed top-0 right-0 h-full w-full sm:w-[450px] bg-white shadow-2xl z-50 flex flex-col"
        >
          {/* Header del Carrito */}
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
            <div>
              <h2 className="text-2xl font-extrabold text-[var(--text-dark)] tracking-tight">Tu Orden</h2>
              <span className="text-sm font-semibold text-[var(--accent-main)] block mt-0.5">{getTotalItems()} artículos seleccionados</span>
            </div>
            <button onClick={toggleCart} className="text-slate-400 hover:text-[var(--accent-main)] hover:rotate-90 hover:bg-blue-50 rounded-xl transition-all duration-300 p-2 cursor-pointer">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Lista de Items */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-[var(--text-dark)] opacity-60">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mb-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                <p className="text-lg font-bold tracking-tight">Tu orden está vacía</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {cart.map((item) => (
                  <div 
                    key={item.id} 
                    className="flex gap-4 p-4 bg-white rounded-2xl shadow-sm border border-slate-100 relative group"
                  >
                    <img src={item.image_url} alt={item.name} className="w-20 h-20 object-contain rounded-xl mix-blend-multiply" />
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="pr-6">
                        <h4 className="font-bold text-sm text-[var(--text-dark)] leading-snug line-clamp-2">{item.name}</h4>
                        <p className="text-[var(--accent-main)] font-extrabold mt-1 text-sm">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(item.price)).replace('COP', '').trim()}</p>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center bg-slate-50 rounded-lg border border-slate-200">
                          <button onClick={() => decreaseQuantity(item.id)} className="w-8 h-8 flex items-center justify-center hover:bg-slate-200 text-[var(--text-dark)] font-bold transition-colors rounded-l-lg cursor-pointer">-</button>
                          <span className="w-8 text-sm font-bold text-[var(--text-dark)] text-center">{item.quantity}</span>
                          <button onClick={() => addToCart(item)} className="w-8 h-8 flex items-center justify-center hover:bg-slate-200 text-[var(--text-dark)] font-bold transition-colors rounded-r-lg cursor-pointer">+</button>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => removeFromCart(item.id)} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 transition-colors cursor-pointer" title="Eliminar">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-slate-100 bg-white">
              <div className="flex justify-between items-baseline mb-6">
                <span className="text-sm font-bold text-[var(--text-muted)] uppercase tracking-wider">Subtotal</span>
                <span className="text-3xl font-extrabold tracking-tight text-[var(--text-dark)]">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(getTotal())).replace('COP', '').trim()}</span>
              </div>
              <button 
                onClick={() => {
                  toggleCart();
                  navigate('/checkout');
                }}
                className="btn-shimmer w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold py-4 px-4 rounded-xl transition-all duration-300 mb-3 flex items-center justify-center cursor-pointer shadow-lg shadow-blue-500/20 active:scale-[0.98]"
              >
                Proceder al pago
              </button>
              <button onClick={clearCart} className="w-full bg-white hover:bg-red-50 border border-slate-200 text-slate-500 font-bold py-3 px-4 rounded-xl transition-colors text-sm cursor-pointer hover:text-red-600 hover:border-red-200">
                Vaciar carrito
              </button>
            </div>
          )}
        </motion.div>
      </>
    )}
    </AnimatePresence>,
    document.body
  );
}
