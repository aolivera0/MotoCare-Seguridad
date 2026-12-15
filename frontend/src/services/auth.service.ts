import axios from "axios";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}`,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface LoginData {
  correo: string;
  password: string;
  /** Token de Cloudflare Turnstile (CAPTCHA). Opcional en desarrollo. */
  turnstileToken?: string;
}

export interface RegisterData {
  nombres: string;
  apellidos: string;
  correo: string;
  password: string;
  rol: "Comprador" | "Vendedor";
  /** Token de Cloudflare Turnstile (CAPTCHA). Opcional en desarrollo. */
  turnstileToken?: string;
}

export interface ForgotPasswordData {
  correo: string;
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

export default api;