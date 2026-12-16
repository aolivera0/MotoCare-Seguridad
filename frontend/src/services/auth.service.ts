import axios from "axios";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}`,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  // Si la llamada ya trae su propio Authorization (p. ej. el token temporal de
  // 2FA durante el login), NO se sobrescribe con el de localStorage.
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface LoginData {
  correo: string;
  password: string;
  turnstileToken?: string;
}

export interface RegisterData {
  nombres: string;
  apellidos: string;
  correo: string;
  password: string;
  rol: "Comprador" | "Vendedor";
  turnstileToken?: string;
}

export interface ForgotPasswordData {
  correo: string;
  turnstileToken?: string;
}

export interface ResetPasswordData {
  token: string;
  password: string;
}

export const login = async (data: LoginData) => {
  const response = await api.post("/auth/login", data);
  return response.data;
};

export const register = async (data: RegisterData) => {
  const response = await api.post("/auth/register", data);
  return response.data;
};

export const forgotPassword = async (data: ForgotPasswordData) => {
  const response = await api.post("/auth/forgot-password", data);
  return response.data;
};

export const resetPassword = async (data: ResetPasswordData) => {
  const response = await api.post("/auth/reset-password", data);
  return response.data;
};

// ===========================================================================
// RNF-14 · Verificación en dos pasos (TOTP)
// ===========================================================================

/** Usuario público que devuelve el backend al completar el inicio de sesión. */
export interface UsuarioSesion {
  id_usuario: number;
  nombres: string;
  apellidos: string;
  correo: string;
  rol: "Comprador" | "Vendedor" | "Admin";
  estado: string;
  totp_habilitado?: boolean;
}

/**
 * Respuesta de /auth/login. Puede ser:
 *  - sesión completa ({ usuario, token }),
 *  - 2FA requerido ({ mfa_requerido, mfa_token }),
 *  - 2FA por configurar, obligatorio para el rol ({ mfa_configuracion_requerida, mfa_token }).
 */
export interface RespuestaLogin {
  usuario?: UsuarioSesion;
  token?: string;
  mfa_requerido?: boolean;
  mfa_configuracion_requerida?: boolean;
  mfa_token?: string;
}

export interface ConfiguracionTotp {
  qr_data_url: string;   // imagen PNG del código QR (generada en el backend)
  otpauth_uri: string;
  secreto_manual: string; // para escribirlo a mano en la app
}

export interface EstadoTotp {
  habilitado: boolean;
  obligatorio: boolean;
  codigos_respaldo_restantes: number;
}

/** Cabecera con un token explícito (el temporal de 2FA). Sin token → usa el de la sesión. */
const conToken = (token?: string) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;

/** Paso 2 del login: código TOTP (6 dígitos) o código de respaldo. */
export const verificarSegundoFactor = async (
  mfaToken: string,
  datos: { codigo?: string; codigo_respaldo?: string }
) => {
  const response = await api.post("/auth/2fa/verificar", datos, conToken(mfaToken));
  return response.data;
};

/** Genera el QR. `token` = mfa_token si el Admin se está enrolando durante el login. */
export const configurarSegundoFactor = async (token?: string): Promise<ConfiguracionTotp> => {
  const response = await api.post("/auth/2fa/configurar", undefined, conToken(token));
  return response.data.data;
};

/** Confirma el enrolamiento con un código. Devuelve los 10 códigos de respaldo (y la sesión si aplica). */
export const activarSegundoFactor = async (codigo: string, token?: string) => {
  const response = await api.post("/auth/2fa/activar", { codigo }, conToken(token));
  return response.data.data as { codigos_respaldo: string[]; token?: string; usuario?: UsuarioSesion };
};

export const estadoSegundoFactor = async (): Promise<EstadoTotp> => {
  const response = await api.get("/auth/2fa/estado");
  return response.data.data;
};

export const desactivarSegundoFactor = async (datos: { password: string; codigo?: string; codigo_respaldo?: string }) => {
  const response = await api.post("/auth/2fa/desactivar", datos);
  return response.data;
};

export const regenerarCodigosRespaldo = async (codigo: string): Promise<string[]> => {
  const response = await api.post("/auth/2fa/codigos-respaldo", { codigo });
  return response.data.data.codigos_respaldo;
};

/** Extrae un mensaje legible de un error de axios (incluye errores de validación Zod). */
export const mensajeDeError = (err: any, porDefecto = "Ocurrió un error inesperado"): string => {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((e: any) => e.mensaje).join(", ");
  }
  return data?.message || err?.message || porDefecto;
};

export default api;