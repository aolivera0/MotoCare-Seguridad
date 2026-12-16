import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthLayout from "../../components/Layout/AuthLayout";
import Turnstile from "../../components/Turnstile";
import { forgotPassword } from "../../services/auth.service";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [correo, setCorreo] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  // Cambia tras cada envío fallido para montar un widget nuevo: el token anterior ya se gastó.
  const [intentoCaptcha, setIntentoCaptcha] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setLoading(true);
      setMensaje("");
      setError("");

      await forgotPassword({
        correo,
        turnstileToken: turnstileToken || undefined,
      });

      setMensaje(
        "Si el correo existe, hemos enviado un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada o spam."
      );
      
      setTimeout(() => {
        navigate("/login");
      }, 5000);

    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "No fue posible enviar el correo."
      );
      setTurnstileToken("");
      setIntentoCaptcha((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout isLogin={false}>
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold">
          Recuperar contraseña
        </h1>

        <p className="text-gray-500 mt-2">
          Ingresa tu correo electrónico
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">

        <input
          type="email"
          placeholder="Correo electrónico"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          required
          className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
        />

        {mensaje && (
          <div className="rounded-lg border border-green-400 bg-green-100 px-4 py-3 text-green-700 text-sm">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-400 bg-red-100 px-4 py-3 text-red-700 text-sm">
            {error}
          </div>
        )}

        <Turnstile key={intentoCaptcha} onVerify={setTurnstileToken} />

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-[var(--accent-main)] text-white hover:bg-blue-800 transition-colors disabled:opacity-50 font-medium"
        >
          {loading ? "Enviando..." : "Enviar enlace"}
        </button>
      </form>
    </AuthLayout>
  );
}