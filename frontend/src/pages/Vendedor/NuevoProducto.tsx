import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

export default function NuevoProducto() {
  const navigate = useNavigate();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Catálogos desde el backend
  const [categorias, setCategorias] = useState<any[]>([]);
  const [motos, setMotos] = useState<any[]>([]);

  // Campos del formulario
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('');
  const [imagen, setImagen] = useState<File | null>(null);
  const [motosCompatibles, setMotosCompatibles] = useState<number[]>([]);

    // Fetch de categorías y catálogo de motos
    useEffect(() => {
      const fetchCatalogos = async () => {
        try {
          const [resCats, resMotos] = await Promise.all([
            api.get(`/productos/categorias`),
            api.get(`/motos/catalogo`)
          ]);

          setCategorias(resCats.data.data || []);
          setMotos(resMotos.data || []);
        } catch (err) {
          console.error('Error cargando catálogos:', err);
          setError('No se pudieron cargar los catálogos. Verifica la conexión con el servidor.');
        }
      };

      fetchCatalogos();
    }, []);

  const handleCheckboxChange = (idMoto: number) => {
    if (motosCompatibles.includes(idMoto)) {
      setMotosCompatibles(motosCompatibles.filter(id => id !== idMoto));
    } else {
      setMotosCompatibles([...motosCompatibles, idMoto]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!categoriaSeleccionada) {
      setError('Por favor selecciona una categoría.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      setError('Debes iniciar sesión para publicar un producto.');
      return;
    }

    setCargando(true);

    try {
      const formData = new FormData();
      formData.append('nombre', nombre);
      formData.append('precio', precio);
      formData.append('stock', stock);
      formData.append('id_categoria', categoriaSeleccionada);
      if (imagen) {
        formData.append('imagen', imagen);
      }
      
      formData.append('motosCompatibles', JSON.stringify(motosCompatibles));

      await api.post(`/productos`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setSuccess(true);
      // Limpiar formulario
      setNombre('');
      setPrecio('');
      setStock('');
      setCategoriaSeleccionada('');
      setImagen(null);
      setMotosCompatibles([]);
      
      const fileInput = document.getElementById('imagen-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

      setTimeout(() => {
        navigate('/catalogo');
      }, 2000);

    } catch (err: any) {
      setError(err.message || 'Error al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in-up text-[var(--text-dark)]">
      <div className="border-b border-[var(--border-color)] pb-6 mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--text-dark)] mb-2">Publicar Repuesto</h1>
        <p className="text-[var(--text-dark)] opacity-70 text-sm">Registra una nueva pieza en el ecosistema. Sujeto a auditoría técnica.</p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6 border border-red-200 font-medium animate-fade-in-up flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
        </div>
      )}

      {success && (
        <div className="bg-[var(--card-bg)] text-[var(--accent-main)] p-4 rounded-xl text-sm mb-6 border-l-4 border-[var(--accent-main)] shadow-sm font-medium animate-fade-in-up flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Registro exitoso. La pieza ha sido enviada al panel de auditoría. Redirigiendo...
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[var(--card-bg)] p-8 rounded-xl shadow-sm border border-[var(--border-color)] space-y-8 animate-fade-in-up delay-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-2">Nombre / Referencia de la pieza *</label>
            <input
              type="text"
              required
              placeholder="Ej. Kit de Arrastre Premium X-Ring"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-2">Precio de Lista (COP) *</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[var(--text-dark)] opacity-50 font-bold">$</span>
              <input
                type="number"
                required
                min="1"
                placeholder="0"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                className="w-full pl-9 bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-2">Unidades (Stock) *</label>
            <input
              type="number"
              required
              min="0"
              placeholder="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-2">Categoría *</label>
            <select
              required
              value={categoriaSeleccionada}
              onChange={(e) => setCategoriaSeleccionada(e.target.value)}
              className="w-full bg-[var(--page-bg)] border border-[var(--border-color)] rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-[var(--accent-main)] focus:border-[var(--accent-main)] transition-colors cursor-pointer"
            >
              <option value="">Seleccionar sistema...</option>
              {categorias.map(cat => (
                <option key={cat.id_categoria} value={cat.id_categoria}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-2">Fotografía Técnica *</label>
            <input
              id="imagen-file"
              type="file"
              accept="image/*"
              required
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  setImagen(e.target.files[0]);
                }
              }}
              className="w-full text-sm text-[var(--text-dark)] opacity-80 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:bg-[var(--accent-main)]/10 file:text-[var(--accent-main)] hover:file:bg-[var(--accent-main)]/20 file:transition-colors cursor-pointer"
            />
          </div>
        </div>

        {/* Motos Compatibles */}
        <div className="pt-6 border-t border-[var(--border-color)]">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)] mb-1">
            Matriz de Compatibilidad
          </label>
          <p className="text-xs text-[var(--text-dark)] opacity-60 mb-5">Selecciona los chasís y motores que soportan esta pieza.</p>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {motos.map(moto => (
              <label 
                key={moto.id_catalogo_moto} 
                className={`flex items-center gap-3 p-3 rounded-lg border text-sm cursor-pointer transition-all duration-200 ${
                  motosCompatibles.includes(moto.id_catalogo_moto)
                    ? 'bg-[var(--accent-main)]/5 border-[var(--accent-main)] text-[var(--accent-main)] font-semibold shadow-sm'
                    : 'bg-[var(--page-bg)] border-transparent text-[var(--text-dark)] hover:bg-gray-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={motosCompatibles.includes(moto.id_catalogo_moto)}
                  onChange={() => handleCheckboxChange(moto.id_catalogo_moto)}
                  className="rounded border-gray-300 text-[var(--accent-main)] focus:ring-[var(--accent-main)]"
                />
                <span>
                  {moto.marca} {moto.modelo} <span className="opacity-60 font-normal">({moto.cilindraje}cc)</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Botón de Enviar */}
        <div className="flex justify-end pt-6 border-t border-[var(--border-color)]">
          <button
            type="submit"
            disabled={cargando}
            className="bg-[var(--accent-main)] hover:bg-blue-800 text-white font-medium px-8 py-3.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-95 flex items-center gap-2"
          >
            {cargando ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Procesando...
              </>
            ) : (
              <>Enviar a Auditoría</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
