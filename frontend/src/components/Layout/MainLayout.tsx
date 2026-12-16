import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Menu, X, ShoppingCart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Cart from "../Cart";
import { useCartStore } from "../../store/useCartStore";

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState("");
  const clearCart = useCartStore((state) => state.clearCart);
  const toggleCart = useCartStore((state) => state.toggleCart);
  const totalItems = useCartStore((state) => state.cart.reduce((sum, item) => sum + item.quantity, 0));
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("usuario");

    if (!token || !userStr) {
      navigate("/login");
      return;
    }

    try {
      const user = JSON.parse(userStr);
      setNombre(user.nombres);
      setRol(user.rol);
    } catch (e) {
      console.error("Error al parsear el usuario", e);
      navigate("/login");
    }
  }, [navigate]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleSalir = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    clearCart(); // Limpiar el carrito globalmente
    navigate("/login");
  };

  const navLinkClass = (path: string) =>
    `px-2 py-1.5 text-sm font-semibold transition-all rounded-lg ${
      location.pathname === path
        ? "bg-blue-50 text-[var(--accent-main)]"
        : "text-[var(--text-muted)] hover:text-[var(--text-dark)] hover:bg-slate-100"
    }`;

  const navLinks = [
    {
      to: "/catalogo",
      label: "Catálogo",
      roles: ["Comprador", "Vendedor", "Admin"],
    },

    {
      to: "/comprador/mis-compras",
      label: "Mis Compras",
      roles: ["Comprador"],
    },
    { to: "/garaje", label: "Mi Garaje", roles: ["Comprador"] },

    {
      to: "/vendedor/mis-productos",
      label: "Mis Productos",
      roles: ["Vendedor"],
    },
    { to: "/vendedor/mis-ventas", label: "Mis Ventas", roles: ["Vendedor"] },
    {
      to: "/vendedor/nuevo-producto",
      label: "Publicar Repuesto",
      roles: ["Vendedor"],
    },

    { to: "/admin/dashboard", label: "Panel Admin", roles: ["Admin"] },
    // RNF-10: eventos de la auditoría en tiempo real
    { to: "/admin/seguridad", label: "Monitor", roles: ["Admin"] },

    // RNF-14: configuración de la verificación en dos pasos
    { to: "/cuenta/seguridad", label: "Seguridad", roles: ["Comprador", "Vendedor", "Admin"] },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--text-main)] font-sans overflow-x-hidden relative selection:bg-blue-100">
      
      {/* Navbar Superior Clean/Premium con Glassmorphism */}
      <nav className="glass-card sticky top-0 z-40 border-b border-[var(--border-color)]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            {/* Logo */}
            <div className="flex items-center">
              <Link
                to="/catalogo"
                className="text-2xl font-extrabold tracking-tight text-[var(--text-dark)] hover:opacity-80 transition-opacity flex items-center gap-1.5"
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--accent-main)] mr-1">
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                  <line x1="4" y1="22" x2="4" y2="15"></line>
                </svg>
                Moto<span className="text-[var(--accent-main)]">Care</span>
              </Link>

              {/* Navegación escritorio */}
              <div className="hidden md:flex md:ml-12 md:space-x-4">
                {navLinks
                  .filter((link) => link.roles.includes(rol))
                  .map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      className={navLinkClass(link.to)}
                    >
                      {link.label}
                    </Link>
                  ))}
              </div>
            </div>

            {/* Parte derecha */}
            <div className="flex items-center gap-4 md:gap-6">
              {/* Botón Carrito */}
              {rol === "Comprador" && (
                <button
                  onClick={toggleCart}
                  className="relative p-2 text-[var(--text-dark)] hover:text-[var(--accent-main)] hover:bg-blue-50 rounded-xl transition-all cursor-pointer active:scale-95"
                >
                  <ShoppingCart size={24} strokeWidth={2} />
                  {totalItems > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold h-5 w-5 flex items-center justify-center rounded-full border-2 border-white shadow-sm">
                      {totalItems}
                    </span>
                  )}
                </button>
              )}

              {/* Usuario escritorio */}
              <div className="hidden md:flex flex-col items-end border-l border-slate-200 pl-6">
                <span className="text-sm font-bold text-[var(--text-dark)]">{nombre}</span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">{rol}</span>
              </div>

              {/* Botón salir escritorio */}
              <button
                onClick={handleSalir}
                className="hidden md:block px-4 py-2 text-sm font-bold bg-slate-100 text-[var(--text-dark)] hover:bg-slate-200 rounded-xl transition-colors"
              >
                Salir
              </button>

              {/* Hamburguesa */}
              <button
                className="md:hidden p-2 rounded-xl bg-slate-100 text-[var(--text-dark)] hover:bg-slate-200 transition"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? <X size={22} strokeWidth={2.5} /> : <Menu size={22} strokeWidth={2.5} />}
              </button>
            </div>
          </div>

          {/* Menú móvil */}
          <div
            className={`md:hidden overflow-hidden transition-all duration-300 ${
              menuOpen ? "max-h-[500px] pb-5" : "max-h-0"
            }`}
          >
            <div className="border-t border-[var(--border-color)] pt-4 space-y-1">
              {navLinks
                .filter((link) => link.roles.includes(rol))
                .map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`block rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      location.pathname === link.to
                        ? "bg-[var(--accent-main)] text-white"
                        : "text-[var(--text-dark)] hover:bg-slate-100"
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}

              <div className="border-t border-[var(--border-color)] mt-4 pt-4 px-4">
                <p className="font-bold text-[var(--text-dark)]">{nombre}</p>
                <p className="text-sm font-semibold text-[var(--text-muted)] mb-4">{rol}</p>
                <button
                  onClick={handleSalir}
                  className="w-full rounded-xl bg-slate-100 py-3 text-[var(--text-dark)] font-bold hover:bg-slate-200 transition"
                >
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Contenido Principal con Animación */}
      <AnimatePresence mode="wait">
        <motion.main 
          key={location.pathname}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 w-full max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-10 relative z-10"
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>

      {/* Ghost Rider Motorcycle Ambient */}
      {rol === "Comprador" && <Cart />}
    </div>
  );
}
