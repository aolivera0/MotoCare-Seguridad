import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Trash2, AlertTriangle } from "lucide-react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import type { MotoUsuario } from "../../types";

export default function Garaje() {
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [misMotos, setMisMotos] = useState<MotoUsuario[]>([]);
  const [catalogoMotos, setCatalogoMotos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);

  // Estado del formulario
  const [motoSeleccionada, setMotoSeleccionada] = useState('');
  const [kilometraje, setKilometraje] = useState('');

  // Estado del Historial Modal
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [motoEnFoco, setMotoEnFoco] = useState<any | null>(null);

  // Estado para eliminar moto
  const [motoAEliminar, setMotoAEliminar] = useState<MotoUsuario | null>(null);
  const [eliminando, setEliminando] = useState(false);

  // Cargar el catálogo y las motos del usuario al montar el componente
  useEffect(() => {
    const fetchData = async () => {
      try {
        const resCatalogo = await api.get(`/motos/catalogo`);
        const dataCatalogo = resCatalogo.data;
        setCatalogoMotos(dataCatalogo);

        const token = localStorage.getItem('token');
        if (token) {
          try {
            const resMisMotos = await api.get(`/motos`);
            setMisMotos(resMisMotos.data);
          } catch (e) {
            console.error(e);
          }
        }
      } catch (error) {
        console.error('Error cargando datos:', error);
      } finally {
        setCargando(false);
      }
    };
    fetchData();
  }, []);

  // Manejar el cierre del modal de eliminación con la tecla Escape
  useEffect(() => {
    if (!motoAEliminar) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMotoAEliminar(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [motoAEliminar]);

  const handleAgregarMoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motoSeleccionada || !kilometraje) return;

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Debes iniciar sesión para agregar motos a tu garaje');
      return;
    }

    try {
      await api.post(`/motos`, {
        id_catalogo_moto: motoSeleccionada,
        kilometraje_actual: kilometraje
      });

      const resMisMotos = await api.get(`/motos`);
      setMisMotos(resMisMotos.data);
      setMostrarFormulario(false);
      setMotoSeleccionada('');
      setKilometraje('');
    } catch (error) {
      console.error(error);
      alert('Ocurrió un error al guardar la motocicleta.');
    }
  };

  const handleEliminarMoto = async () => {
    if (!motoAEliminar) return;
    setEliminando(true);

    try {
        await api.delete(`/motos/${motoAEliminar.id_moto_usuario}`);
        setMisMotos(prev =>
            prev.filter(
                moto => moto.id_moto_usuario !== motoAEliminar.id_moto_usuario
            )
        );
        setMotoAEliminar(null);
    } catch (error) {
        console.error(error);
        alert("No fue posible eliminar la motocicleta.");
    } finally {
        setEliminando(false);
    }
  };

  const abrirHistorial = (moto: any) => {
    setMotoEnFoco(moto);
    setHistorialAbierto(true);
  };

  const cerrarHistorial = () => {
    setHistorialAbierto(false);
    setMotoEnFoco(null);
  };

  if (cargando) return <div className="flex h-screen items-center justify-center text-xl text-[var(--text-dark)] font-medium tracking-wide animate-pulse">Cargando garaje...</div>;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6 text-[var(--text-main)]"
    >
      <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-6 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-dark)] tracking-tight">Mi Garaje</h1>
          <p className="text-[var(--text-muted)] font-medium mt-1">Gestión de flota y estado de mantenimiento.</p>
        </div>
        <button 
          onClick={() => setMostrarFormulario(!mostrarFormulario)}
          className={`px-5 py-2.5 rounded-xl font-bold transition-all shadow-md active:scale-95 text-sm ${mostrarFormulario ? 'bg-white text-[var(--text-dark)] border border-slate-200 hover:bg-slate-50 shadow-sm' : 'btn-shimmer bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-500/30 hover:shadow-blue-500/40'}`}
        >
          {mostrarFormulario ? 'Cancelar' : '+ Añadir Moto'}
        </button>
      </div>

      {mostrarFormulario && (
        <div className="bg-[var(--card-bg)] p-6 rounded-xl shadow-sm border border-[var(--border-color)] mb-8 animate-fade-in-up">
          <h2 className="text-xl font-semibold mb-4 text-[var(--accent-main)]">Registrar Nueva Motocicleta</h2>
          <form onSubmit={handleAgregarMoto} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
            
            <div>
              <label className="block text-sm font-medium text-[var(--text-dark)] mb-2 opacity-80">Selecciona tu Moto</label>
              <select 
                required
                value={motoSeleccionada}
                onChange={(e) => setMotoSeleccionada(e.target.value)}
                className="w-full bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors cursor-pointer"
              >
                <option value="">-- Elige una moto --</option>
                {catalogoMotos.map(moto => (
                  <option key={moto.id_catalogo_moto} value={moto.id_catalogo_moto}>
                    {moto.marca} {moto.modelo} ({moto.cilindraje}cc)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-dark)] mb-2 opacity-80">Kilometraje Actual (km)</label>
              <input 
                type="number"
                required
                min="0"
                placeholder="Ej. 15000"
                value={kilometraje}
                onChange={(e) => setKilometraje(e.target.value)}
                className="w-full bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors"
              />
            </div>

            <button 
              type="submit"
              className="btn-shimmer bg-gradient-to-r from-[var(--text-dark)] to-slate-800 hover:from-[var(--accent-main)] hover:to-indigo-600 text-white px-4 py-2.5 rounded-xl font-bold shadow-md transition-all w-full"
            >
              Guardar en Garaje
            </button>
          </form>
        </div>
      )}

      {/* Lista de Motos */}
      {misMotos.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-20 soft-card"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto mb-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <h3 className="text-xl font-bold text-[var(--text-dark)]">Tu garaje está vacío</h3>
          <p className="text-[var(--text-muted)] mt-1 font-medium">Agrega tu primera moto para empezar a recibir alertas de mantenimiento.</p>
        </motion.div>
      ) : (
        <motion.div 
          initial="hidden"
          animate="visible"
          variants={{
            visible: { transition: { staggerChildren: 0.1 } }
          }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {misMotos.map((moto) => (
            <motion.div 
              key={moto.id_moto_usuario} 
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
              }}
              className="soft-card flex flex-col overflow-hidden relative group"
            >
              <div className="h-32 bg-slate-50 p-6 flex flex-col justify-end border-b border-[var(--border-color)] relative overflow-hidden">
                <button
                     onClick={() => {
                      setMotoAEliminar(moto);
                    }}
                    className="absolute top-4 right-4 z-50 p-2 rounded-xl bg-white shadow-sm border border-slate-100 hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                    <Trash2 size={18}/>
                </button>
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-10 -mt-10"></div>
                <span className="text-[var(--accent-main)] text-xs font-extrabold uppercase tracking-widest relative z-10 mb-1">
                    {moto.marca}
                </span>

                <h3 className="text-[var(--text-dark)] text-2xl font-extrabold tracking-tight relative z-10">
                    {moto.modelo}
                </h3>
              </div>
              <div className="p-6 bg-white flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-[var(--text-muted)] text-sm font-semibold">Cilindraje</span>
                  <span className="font-bold text-[var(--text-dark)] bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100">{moto.cilindraje} cc</span>
                </div>
                <div className="flex justify-between items-center mb-6">
                  <span className="text-[var(--text-muted)] text-sm font-semibold">Kilometraje</span>
                  <span className="font-bold text-[var(--text-dark)]">{Number(moto.kilometraje_actual).toLocaleString()} km</span>
                </div>
                <div className="mt-auto pt-5 border-t border-[var(--border-color)] flex justify-between items-center">
                  <span className="text-sm font-bold text-[var(--accent-main)] flex items-center gap-1.5 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Al día
                  </span>
                  <button 
                    onClick={() => abrirHistorial(moto)}
                    className="text-[var(--text-dark)] text-sm font-bold hover:text-[var(--accent-main)] transition-colors cursor-pointer"
                  >
                    Ver Historial &rarr;
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Modal Historial de Mantenimiento Simulador */}
      {historialAbierto && motoEnFoco && createPortal(
        <AnimatePresence>
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute w-screen inset-0 bg-gray-900/40 backdrop-blur-sm animate-fade-in" onClick={cerrarHistorial}></div>
          <motion.div 
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="bg-[var(--card-bg)] rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col relative z-10 overflow-hidden">
            <div className="p-6 border-b border-[var(--border-color)] flex justify-between items-center bg-[var(--page-bg)]">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-dark)]">Historial de Mantenimiento</h2>
                <p className="text-sm text-[var(--accent-main)] font-medium">{motoEnFoco.marca} {motoEnFoco.modelo}</p>
              </div>
              <button onClick={cerrarHistorial} className="text-gray-400 hover:text-red-500 transition-colors p-2 cursor-pointer rounded-full hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto bg-white">
              <div className="relative border-l-2 border-[var(--border-color)] ml-3 md:ml-6 space-y-8">
                
                {/* Simulación Item Historial 1 */}
                <div className="relative pl-6">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[var(--accent-main)] border-4 border-white"></div>
                  <div className="bg-[var(--page-bg)] p-4 rounded-lg border border-[var(--border-color)] shadow-sm">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-[var(--text-dark)]">Revisión Preventiva General</h4>
                      <span className="text-xs font-semibold text-[var(--accent-main)] bg-[var(--accent-main)]/10 px-2 py-1 rounded">Hoy</span>
                    </div>
                    <p className="text-sm text-[var(--text-dark)] opacity-80 mb-3">Mantenimiento PRO (Automático): Revisión de niveles de líquidos, tensión de cadena y estado de frenos registrado según odómetro actual ({Number(motoEnFoco.kilometraje_actual).toLocaleString()} km).</p>
                    <div className="flex gap-4 text-xs font-medium opacity-60">
                      <span className="flex items-center gap-1"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> Estado: Realizado</span>
                      <span className="flex items-center gap-1"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> Costo: $0</span>
                    </div>
                  </div>
                </div>

                {/* Simulación Item Historial 2 */}
                <div className="relative pl-6">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-gray-300 border-4 border-white"></div>
                  <div className="bg-white p-4 rounded-lg border border-[var(--border-color)] opacity-60">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-[var(--text-dark)]">Próximo Mantenimiento: Cambio de Aceite</h4>
                      <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded">Pendiente</span>
                    </div>
                    <p className="text-sm text-[var(--text-dark)] mb-3">Sugerido para cuando la motocicleta alcance los {Number(motoEnFoco.kilometraje_actual + 2500).toLocaleString()} km.</p>
                  </div>
                </div>

              </div>
            </div>
            
            <div className="p-4 border-t border-[var(--border-color)] bg-[var(--page-bg)] text-center">
              <p className="text-xs text-[var(--text-dark)] opacity-70">El historial detallado se actualiza de forma automática a través del servicio Mantenimiento PRO.</p>
            </div>
          </motion.div>
        </motion.div>
        </AnimatePresence>
      , document.body)}

      {motoAEliminar && createPortal(
        <AnimatePresence>
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setMotoAEliminar(null)}>
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="w-full max-w-md rounded-2xl bg-white shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
                <h2 className="text-xl font-bold text-[var(--text-dark)] flex items-center gap-2">
                    <AlertTriangle className="text-red-500" /> Eliminar motocicleta
                </h2>

                <p className="mt-4 text-[var(--text-main)] font-medium">
                    ¿Estás seguro de eliminar
                    <span className="font-bold text-[var(--text-dark)] bg-slate-50 px-1.5 py-0.5 rounded ml-1 mr-1 border border-slate-200">
                        {motoAEliminar.marca} {motoAEliminar.modelo}
                    </span>
                    de tu garaje?
                </p>

                <p className="mt-2 text-sm text-[var(--text-muted)] font-medium">
                    Esta acción no se puede deshacer. Perderás el historial.
                </p>

                <div className="mt-8 flex justify-end gap-3">
                    <button
                        onClick={() => setMotoAEliminar(null)}
                        disabled={eliminando}
                        className="px-5 py-2.5 rounded-xl border border-[var(--border-color)] hover:bg-slate-50 transition-colors font-bold text-sm text-[var(--text-dark)]"
                    >
                        Cancelar
                    </button>

                    <button
                        onClick={handleEliminarMoto}
                        disabled={eliminando}
                        className="px-5 py-2.5 rounded-xl bg-red-600 text-white hover:bg-red-700 transition-colors font-bold text-sm disabled:opacity-60 shadow-md shadow-red-600/20"
                    >
                        {eliminando ? "Eliminando..." : "Sí, Eliminar"}
                    </button>
                </div>
            </motion.div>
        </motion.div>
        </AnimatePresence>
      , document.body)}
    </motion.div>
  );
}
