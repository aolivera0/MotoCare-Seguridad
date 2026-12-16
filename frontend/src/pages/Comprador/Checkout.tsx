import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCartStore } from '../../store/useCartStore';
import api from '../../services/api';

const Checkout: React.FC = () => {
  const navigate = useNavigate();
  const { cart, clearCart, getTotal } = useCartStore();
  
  // Nuevos estados para el formulario extendido
  const [formData, setFormData] = useState({
    pais: 'Colombia',
    ciudad: '',
    direccion: '',
    telefono: '',
    codigoPostal: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!formData.direccion.trim() || !formData.ciudad.trim() || !formData.telefono.trim()) {
      setError('Por favor completa los campos obligatorios (*)');
      setLoading(false);
      return;
    }

    if (cart.length === 0) {
      setError('El carrito está vacío');
      setLoading(false);
      return;
    }

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No estás autenticado. Por favor inicia sesión.');
        setLoading(false);
        return;
      }

      // Concatenar todos los datos para mandarlos en un solo string al backend (direccion_envio)
      const direccion_envio = `${formData.direccion}, ${formData.ciudad}, ${formData.pais}. Tel: ${formData.telefono}${formData.codigoPostal ? `, CP: ${formData.codigoPostal}` : ''}`;

      // El precio no se envía: el backend lo toma de la base de datos (integridad de precios)
      const detalles = cart.map(item => ({
        id_producto: item.id,
        cantidad: item.quantity
      }));

      const response = await api.post('/pedidos', {
        direccion_envio,
        detalles
      });

      if (response.data.status === 'success' || response.data.success) {
        clearCart();
        
        if (response.data.data?.init_point || response.data.init_point) {
          window.location.href = response.data.data?.init_point || response.data.init_point;
        } else {
          alert('Pedido creado con éxito');
          navigate('/catalogo');
        }
      }

    } catch (err: any) {
      console.error('Error al crear pedido:', err);
      setError(err.response?.data?.message || 'Error al procesar el pago');
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center mt-10 soft-card">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto mb-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
        <h1 className="text-3xl font-extrabold mb-2 text-[var(--text-dark)]">El carrito está vacío</h1>
        <p className="text-[var(--text-muted)] font-medium mb-8">No has seleccionado ningún repuesto aún.</p>
        <button
          onClick={() => navigate('/catalogo')}
          className="btn-shimmer bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold py-3.5 px-8 rounded-xl transition-all inline-flex items-center gap-2 shadow-lg shadow-blue-500/20 active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
          </svg>
          Volver al catálogo
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto text-[var(--text-dark)] animate-fade-in-up mt-4">
      <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-10">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2">
          <div className="soft-card p-8">
            <h2 className="text-2xl font-extrabold mb-8 text-[var(--text-dark)] border-b border-slate-100 pb-4 flex items-center gap-3">
              <span className="bg-blue-50 text-[var(--accent-main)] w-8 h-8 rounded-full flex items-center justify-center text-sm">1</span>
              Datos de Envío
            </h2>
            <form onSubmit={handleSubmit} className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-2">País *</label>
                  <select
                    name="pais"
                    value={formData.pais}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border-none rounded-xl py-3 px-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all font-semibold cursor-pointer"
                  >
                    <option value="Colombia">Colombia</option>
                    <option value="México">México</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-2">Ciudad *</label>
                  <input
                    type="text"
                    name="ciudad"
                    value={formData.ciudad}
                    onChange={handleChange}
                    required
                    className="w-full bg-slate-50 border-none rounded-xl py-3 px-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all font-semibold"
                    placeholder="Ej. Bogotá"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-500 mb-2">Dirección de entrega *</label>
                <input
                  type="text"
                  name="direccion"
                  value={formData.direccion}
                  onChange={handleChange}
                  required
                  className="w-full bg-slate-50 border-none rounded-xl py-3 px-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all font-semibold"
                  placeholder="Ej. Calle 123 # 45-67, Apto 801"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-4">
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-2">Teléfono de contacto *</label>
                  <input
                    type="tel"
                    name="telefono"
                    value={formData.telefono}
                    onChange={handleChange}
                    required
                    className="w-full bg-slate-50 border-none rounded-xl py-3 px-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all font-semibold"
                    placeholder="Ej. 3001234567"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-2">Código Postal (Opcional)</label>
                  <input
                    type="text"
                    name="codigoPostal"
                    value={formData.codigoPostal}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border-none rounded-xl py-3 px-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all font-semibold"
                    placeholder="Ej. 110111"
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-4 rounded-xl mb-6 text-sm font-semibold flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-shimmer w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-4 px-6 rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/30 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Conectando con pasarela segura...
                  </>
                ) : (
                  <>Completar Pedido con MercadoPago</>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="soft-card p-6 sticky top-28 bg-white/50 backdrop-blur-xl">
            <h2 className="text-xl font-extrabold mb-6 text-[var(--text-dark)] border-b border-slate-100 pb-4 flex items-center gap-3">
              <span className="bg-slate-100 text-slate-500 w-7 h-7 rounded-full flex items-center justify-center text-xs">2</span>
              Tu Resumen
            </h2>
            
            <div className="space-y-4 max-h-72 overflow-y-auto pr-2 mb-6">
              {cart.map((item) => (
                <div key={item.id} className="flex gap-4 p-3 bg-white rounded-xl border border-slate-50 shadow-sm">
                  <img src={item.image_url} alt={item.name} className="w-16 h-16 object-contain rounded-lg bg-slate-50 p-2 mix-blend-multiply" />
                  <div className="flex-1 flex flex-col justify-center">
                    <p className="font-bold text-sm line-clamp-2 leading-snug mb-1 text-[var(--text-dark)]">{item.name}</p>
                    <div className="flex justify-between items-center mt-auto">
                      <p className="text-xs font-semibold text-slate-400">x{item.quantity}</p>
                      <p className="font-extrabold text-sm text-[var(--text-dark)]">
                        {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(item.price * item.quantity)).replace('COP', '').trim()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-900 p-5 rounded-2xl text-white shadow-lg shadow-slate-900/20">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-sm font-medium text-slate-400">Total a Pagar</span>
                <span className="text-3xl font-extrabold text-white">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(Number(getTotal())).replace('COP', '').trim()}</span>
              </div>
              <p className="text-[10px] text-slate-400 font-semibold tracking-wider text-right uppercase">Impuestos incluidos</p>
            </div>

            <button
              onClick={() => navigate('/catalogo')}
              className="w-full mt-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 font-bold py-3.5 px-4 rounded-xl transition-colors text-sm active:scale-95"
            >
              ← Añadir más repuestos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
