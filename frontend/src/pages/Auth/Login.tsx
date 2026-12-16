import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/Layout/AuthLayout';
import Turnstile from '../../components/Turnstile';
import {
  login,
  verificarSegundoFactor,
  mensajeDeError,
  type RespuestaLogin,
  type UsuarioSesion,
} from "../../services/auth.service";
import ConfigurarDosPasos from '../../components/Seguridad/ConfigurarDosPasos';

/** Pasos del inicio de sesión (RNF-14). */
type Paso = 'credenciales' | 'codigo' | 'configurar';

export default function Login() {
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  // Cambia tras cada envío para montar un widget nuevo: el token anterior ya se gastó.
  const [intentoCaptcha, setIntentoCaptcha] = useState(0);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // --- RNF-14: estado del segundo factor -----------------------------------
  const [paso, setPaso] = useState<Paso>('credenciales');
  // El token temporal (5 min) vive SOLO en memoria: nunca en localStorage.
  const [mfaToken, setMfaToken] = useState('');
  const [codigo, setCodigo] = useState('');
  const [usarRespaldo, setUsarRespaldo] = useState(false);

  /** Guarda la sesión completa y redirige según el rol. */
  const completarSesion = (token: string, usuario: UsuarioSesion) => {
    // Guardar token y datos del usuario
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(usuario));

    // Redirigir según el rol
    if (usuario.rol === 'Admin') {
      navigate('/admin/dashboard');
    } else if (usuario.rol === 'Vendedor') {
      navigate('/vendedor/nuevo-producto');
    } else {
      navigate('/catalogo');
    }
  };

  const volverAlInicio = (mensaje = '') => {
    setPaso('credenciales');
    setMfaToken('');
    setCodigo('');
    setPassword('');
    setError(mensaje);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    
    try {
      const response = await login({
        correo,
        password,
        turnstileToken: turnstileToken || undefined,
      });
      const data: RespuestaLogin = response.data;

      if (data.mfa_requerido && data.mfa_token) {
        // Contraseña correcta, falta el código de la app autenticadora
        setMfaToken(data.mfa_token);
        setPaso('codigo');
      } else if (data.mfa_configuracion_requerida && data.mfa_token) {
        // Rol con 2FA obligatorio (Admin) que aún no lo configura
        setMfaToken(data.mfa_token);
        setPaso('configurar');
      } else if (data.token && data.usuario) {
        completarSesion(data.token, data.usuario);
      }
    } catch (err: any) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
      setTurnstileToken('');
      setIntentoCaptcha((n) => n + 1);
    }
  };

  /** Paso 2: envía el código TOTP o el de respaldo junto con el token temporal. */
  const enviarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const datos = usarRespaldo ? { codigo_respaldo: codigo.trim() } : { codigo };
      const response = await verificarSegundoFactor(mfaToken, datos);
      completarSesion(response.data.token, response.data.usuario);
    } catch (err: any) {
      if (err.response?.status === 401 && /token/i.test(err.response?.data?.message ?? '')) {
        // El token temporal de 5 minutos venció: hay que volver a escribir la contraseña
        volverAlInicio('El tiempo para ingresar el código expiró. Inicia sesión de nuevo.');
      } else {
        setError(mensajeDeError(err, 'Código de verificación inválido'));
        setCodigo('');
      }
    } finally {
      setCargando(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Paso 'configurar': Admin enrolándose por primera vez
  // ---------------------------------------------------------------------------
  if (paso === 'configurar') {
    return (
      <AuthLayout isLogin={true}>
        <div className="text-center mb-4">
          <h1 className="text-xl font-extrabold text-[var(--text-dark)]">Configura la verificación en dos pasos</h1>
          <p className="text-[var(--text-muted)] mt-2 text-sm">
            Por seguridad, las cuentas de administrador deben usar un segundo factor.
          </p>
        </div>
        <ConfigurarDosPasos
          token={mfaToken}
          onCompletado={({ token, usuario }) => (token && usuario ? completarSesion(token, usuario) : volverAlInicio())}
          onCancelar={() => volverAlInicio()}
        />
      </AuthLayout>
    );
  }

  // ---------------------------------------------------------------------------
  // Paso 'codigo': pedir el código de 6 dígitos (o uno de respaldo)
  // ---------------------------------------------------------------------------
  if (paso === 'codigo') {
    return (
      <AuthLayout isLogin={true}>
        <div className="text-center mb-8">
          <h1 className="text-2xl font-extrabold text-[var(--text-dark)]">Verificación en dos pasos</h1>
          <p className="text-[var(--text-muted)] mt-2 text-sm">
            {usarRespaldo
              ? 'Escribe uno de tus códigos de respaldo (XXXXX-XXXXX).'
              : 'Abre tu app autenticadora y escribe el código de 6 dígitos.'}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6 border border-red-100/50 text-center font-medium">
            {error}
          </div>
        )}

        <form onSubmit={enviarCodigo} className="space-y-4">
          {usarRespaldo ? (
            <input
              key="respaldo"
              autoFocus
              required
              maxLength={11}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              placeholder="XXXXX-XXXXX"
              className="block w-full text-center tracking-widest font-mono text-xl py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none"
            />
          ) : (
            <input
              key="totp"
              autoFocus
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="block w-full text-center tracking-[0.5em] font-mono text-2xl py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none"
            />
          )}
          <button
            type="submit"
            disabled={cargando}
            className="w-full py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-70"
          >
            {cargando ? 'Verificando...' : 'Verificar'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => { setUsarRespaldo(!usarRespaldo); setCodigo(''); setError(''); }}
            className="font-semibold text-[var(--accent-main)] hover:text-[var(--accent-hover)]"
          >
            {usarRespaldo ? 'Usar el código de la app' : '¿Perdiste el teléfono? Usa un código de respaldo'}
          </button>
          <button type="button" onClick={() => volverAlInicio()} className="text-slate-500 hover:text-slate-700">
            Volver
          </button>
        </div>
      </AuthLayout>
    );
  }

  // Aviso cuando el interceptor de api.ts cerró una sesión revocada (RNF-08)
  const avisoSesion = searchParams.get('sesion') === 'expirada'
    ? 'Tu sesión terminó (expiró o tu contraseña cambió). Inicia sesión de nuevo.'
    : '';

  return (
    <AuthLayout isLogin={true}>
      <div className="text-center mb-8">
        <h1 className="text-3xl font-extrabold text-[var(--text-dark)] tracking-tight">Bienvenido de nuevo</h1>
        <p className="text-[var(--text-muted)] mt-2 font-medium">Ingresa tus datos para continuar</p>
      </div>

      {(error || avisoSesion) && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6 border border-red-100/50 text-center font-medium">
          {error || avisoSesion}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-slate-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
              </svg>
            </div>
            <input
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
              className="block w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all text-sm font-medium outline-none"
              placeholder="Correo electrónico"
            />
          </div>
        </div>

        <div>
          <div className="relative">
             <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-slate-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
              </svg>
            </div>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="block w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all text-sm font-medium outline-none"
              placeholder="Contraseña"
            />
             <div 
               className="absolute inset-y-0 right-0 pr-4 flex items-center cursor-pointer"
               onClick={() => setShowPassword(!showPassword)}
             >
               {showPassword ? (
                 <svg className="h-5 w-5 text-gray-400 hover:text-gray-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                 </svg>
               ) : (
                 <svg className="h-5 w-5 text-gray-400 hover:text-gray-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                 </svg>
               )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center">
            <input
              id="remember-me"
              name="remember-me"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-slate-300 rounded cursor-pointer"
            />
            <label htmlFor="remember-me" className="ml-2 block text-sm font-medium text-slate-600 cursor-pointer">
              Recordarme
            </label>
          </div>
          <div className="text-sm">
            <Link to="/forgot-password" className="font-semibold text-[var(--accent-main)] hover:text-[var(--accent-hover)] transition-colors">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
        </div>

        <Turnstile key={intentoCaptcha} onVerify={setTurnstileToken} />

        <div className="pt-2">
          <button
            type="submit"
            disabled={cargando}
            className="w-full flex justify-center py-3.5 px-4 rounded-xl shadow-lg shadow-blue-500/30 text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-4 focus:ring-blue-500/20 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {cargando ? 'Iniciando sesión...' : 'Ingresar al sistema'}
          </button>
        </div>
      </form>

      <div className="mt-8 text-center text-sm text-slate-500 font-medium">
        <p>
          ¿Aún no tienes cuenta?{' '}
          <Link to="/registro" className="font-bold text-[var(--text-dark)] hover:text-[var(--accent-main)] transition-colors">
            Crear cuenta nueva
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
