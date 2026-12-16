import axios from 'axios';

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}`,
  withCredentials: true,
});

// Interceptor para añadir el token automáticamente
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de respuesta para extraer el mensaje de error del backend
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // RNF-08: si el backend responde 401 con una sesión guardada, la sesión fue
    // revocada (p. ej. la contraseña se restableció en otro dispositivo, lo que
    // incrementa token_version) o expiró. Se limpia y se vuelve al login.
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      window.location.assign('/login?sesion=expirada');
    }
    if (error.response && error.response.data && error.response.data.message) {
      error.message = error.response.data.message;
    } else if (error.response && error.response.data && error.response.data.error) {
      error.message = error.response.data.error;
    }
    return Promise.reject(error);
  }
);

export default api;
