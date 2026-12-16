import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Auth/Login';
import Registro from './pages/Auth/Registro';
import MainLayout from './components/Layout/MainLayout';
import Garaje from './pages/Comprador/Garaje';
import Checkout from './pages/Comprador/Checkout';
import Home from './pages/Home';
import ResetPassword from "./pages/Auth/ResetPassword";
import ForgotPassword from "./pages/Auth/ForgotPassword";
import NuevoProducto from './pages/Vendedor/NuevoProducto';
import MisProductos from './pages/Vendedor/MisProductos';
import MisVentas from './pages/Vendedor/MisVentas';
import MisCompras from './pages/Comprador/MisCompras';
import AdminDashboard from './pages/Admin/Dashboard';
import MonitorSeguridad from './pages/Admin/MonitorSeguridad'; // RNF-10
import Seguridad from './pages/Cuenta/Seguridad'; // RNF-14

function App() {
  return (
    <Routes>
      {/* Redireccionar raíz al login por defecto */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      
      {/* Rutas Públicas (Autenticación) */}
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      
      {/* Rutas Privadas / Internas usando MainLayout */}
      <Route element={<MainLayout />}>
        <Route path="/catalogo" element={<Home />} />
        <Route path="/garaje" element={<Garaje />} />
        <Route path="/comprador/mis-compras" element={<MisCompras />} />
        <Route path="/vendedor/nuevo-producto" element={<NuevoProducto />} />
        <Route path="/vendedor/mis-productos" element={<MisProductos />} />
        <Route path="/vendedor/mis-ventas" element={<MisVentas />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/seguridad" element={<MonitorSeguridad />} />
        <Route path="/checkout" element={<Checkout />} />
        {/* RNF-14: verificación en dos pasos (todos los roles) */}
        <Route path="/cuenta/seguridad" element={<Seguridad />} />
      </Route>
    </Routes>
  );
}

export default App;
