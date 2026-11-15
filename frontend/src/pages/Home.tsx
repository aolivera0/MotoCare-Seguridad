import "../index.css";
import { useEffect, useState } from "react";
import { Search, X, Zap, Shield, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import api from "../services/api";

import ProductoCard from "../components/ProductoCard";
import type { Producto, ApiResponse } from "../types";

export default function Home() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [idMotoSeleccionada, setIdMotoSeleccionada] = useState<number | null>(
    null,
  );
  const user = localStorage.getItem("usuario")
    ? JSON.parse(localStorage.getItem("usuario") || "{}")
    : null;
  const esComprador = user?.rol === "Comprador";
  const esAdmin = user?.rol === "Admin";

  const handleEliminarProducto = async (idProducto: number) => {
    if (
      !window.confirm(
        "¿Estás seguro de que deseas eliminar este producto permanentemente de la tienda?",
      )
    )
      return;

    try {
      await api.delete(`/productos/${idProducto}`);

      setProductos(productos.filter((p) => p.id_producto !== idProducto));
    } catch (error) {
      console.error("Error al eliminar producto:", error);
      alert("No se pudo eliminar el producto.");
    }
  };

  useEffect(() => {
    const fetchProductos = async () => {
      try {
        const response = await api.get<ApiResponse>("/productos");
        const resJson = response.data;
        setProductos(resJson.data || []);
        if (esComprador) {
        const motosResponse = await api.get<ApiResponse>("/motos");          
        if (motosResponse.data && Array.isArray(motosResponse.data)) {
          const motos = await motosResponse.data;

          if (motos.length > 0) {
            setIdMotoSeleccionada(motos[0].id_catalogo_moto);
          }
        }
      }
      } catch (err: any) {
        setError(err.message || "Ocurrió un error inesperado");
      } finally {
        setLoading(false);
      }
    };

    fetchProductos();
  }, []);

  const listaMotosUnicas = Array.from(
    new Map(
      productos
        .flatMap((p) => p.compatibilidad)
        .map((c) => [c.id_catalogo_moto, c.catalogo_moto]),
    ).values(),
  );

  const productosFiltrados = productos.filter((producto) => {
    const coincideCompatibilidad =
      !idMotoSeleccionada ||
      producto.compatibilidad.some(
        (comp) => comp.id_catalogo_moto === idMotoSeleccionada,
      );

    const texto = busqueda.toLowerCase().trim();

    const coincideBusqueda =
      texto === "" ||
      producto.nombre.toLowerCase().includes(texto) ||
      producto.compatibilidad.some((comp) =>
        `${comp.catalogo_moto.marca} ${comp.catalogo_moto.modelo} ${comp.catalogo_moto.anio}`
          .toLowerCase()
          .includes(texto),
      );

    return coincideCompatibilidad && coincideBusqueda;
  });

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center text-xl text-[var(--text-dark)] font-medium tracking-wide opacity-0 animate-fade-in-up">
        Cargando catálogo...
      </div>
    );
  if (error)
    return (
      <div className="flex h-screen items-center justify-center text-red-500 font-medium text-lg opacity-0 animate-fade-in-up">
        Error: {error}
      </div>
    );

  return (
    <div className="w-full text-[var(--text-dark)]">
      
      {/* Premium Hero Section */}
      <section className="mb-16 relative overflow-hidden rounded-3xl bg-slate-900 text-white min-h-[400px] flex items-center shadow-xl shadow-slate-900/10">
        <div className="absolute inset-0 z-0">
           <img 
            src="https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=100" 
            alt="Motorcycle Performance" 
            className="w-full h-full object-cover opacity-90 object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/90 to-transparent"></div>
        </div>
        
        <div className="relative z-10 p-8 md:p-16 max-w-2xl">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold tracking-wider uppercase mb-6 backdrop-blur-md">
              <Zap size={14} className="text-yellow-400" />
              Alto Rendimiento
            </span>
            <h1 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight mb-4 leading-tight">
              Potencia sin <br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">límites.</span>
            </h1>
            <p className="text-slate-300 text-lg md:text-xl font-light mb-8 max-w-lg">
              Eleva la experiencia de tu motocicleta con piezas diseñadas para la máxima precisión y durabilidad.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => document.getElementById('catalogo-header')?.scrollIntoView({ behavior: 'smooth' })}
                className="bg-white text-slate-900 px-6 py-3 rounded-full font-bold hover:bg-slate-100 transition-colors flex items-center gap-2 shadow-lg active:scale-95"
              >
                Explorar catálogo <ChevronRight size={18} />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <header id="catalogo-header" className="mb-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-6 scroll-mt-24">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-dark)] mb-2">
            Catálogo de Piezas
          </h2>
          <p className="text-[var(--text-muted)] font-medium">
            Encuentra componentes exactos para tu modelo.
          </p>
        </motion.div>

        {/* CONTROLLER: Filtro de Compatibilidad */}
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="soft-card p-2 md:p-3 flex flex-col md:flex-row md:items-center w-full md:w-auto gap-3"
        >
          <div className="relative flex-1 md:w-80">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Buscar productos..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-slate-50 border-none rounded-xl py-2.5 pl-10 pr-10 focus:ring-2 focus:ring-[var(--accent-main)]/20 focus:bg-white focus:outline-none transition-all text-sm font-medium"
            />

            {busqueda && (
              <button
                onClick={() => setBusqueda("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            )}
          </div>
          
          <div className="w-full md:w-56">
            <select
              id="moto-select"
              className="w-full py-2.5 px-3 bg-slate-50 border-none rounded-xl text-sm font-medium text-[var(--text-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-main)]/20 focus:bg-white transition-all cursor-pointer"
              value={idMotoSeleccionada || ""}
              onChange={(e) =>
                setIdMotoSeleccionada(
                  e.target.value ? Number(e.target.value) : null,
                )
              }
            >
              <option value="">Todos los modelos</option>
              {listaMotosUnicas.map((moto) => (
                <option
                  key={moto.id_catalogo_moto}
                  value={moto.id_catalogo_moto}
                >
                  {moto.marca} {moto.modelo} ({moto.anio})
                </option>
              ))}
            </select>
          </div>
        </motion.div>
      </header>

      {/* GRID DE PRODUCTOS */}
      <main>
        {productosFiltrados.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-24 soft-card border-dashed"
          >
            <Shield size={48} strokeWidth={1} className="mx-auto text-slate-300 mb-4" />
            <h3 className="text-xl font-bold text-[var(--text-dark)]">Sin resultados</h3>
            <p className="text-[var(--text-muted)] mt-2 font-medium">
              Intenta ajustar tus filtros de búsqueda o modelo.
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {productosFiltrados.map((producto, index) => (
              <motion.div
                key={producto.id_producto}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
              >
                <ProductoCard
                  producto={producto}
                  esComprador={esComprador}
                  esAdmin={esAdmin}
                  userId={user?.id_usuario}
                  onEliminar={handleEliminarProducto}
                />
              </motion.div>
            ))}
          </div>
        )}
        {productosFiltrados.length > 0 && (
          <p className="text-sm font-semibold text-slate-400 mt-8 text-center">
            Mostrando {productosFiltrados.length} componentes
          </p>
        )}
      </main>
    </div>
  );
}
