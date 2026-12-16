/**
 * RNF-14 · Asistente de configuración de la verificación en dos pasos (TOTP).
 *
 * Se usa en dos lugares:
 *  1. Login de un Admin que aún no tiene 2FA (obligatorio): recibe `token` = mfa_token.
 *  2. Página "Seguridad de la cuenta" de cualquier usuario: sin `token` (usa la sesión).
 *
 * Pasos: (1) escanear QR → (2) escribir el código de 6 dígitos → (3) guardar los
 * 10 códigos de respaldo, que se muestran UNA sola vez.
 */
import { useEffect, useState } from "react";
import {
  activarSegundoFactor,
  configurarSegundoFactor,
  mensajeDeError,
  type ConfiguracionTotp,
  type UsuarioSesion,
} from "../../services/auth.service";
import CodigosRespaldo from "./CodigosRespaldo";

interface Props {
  /** Token temporal del login (Admin). Si se omite, se usa la sesión actual. */
  token?: string;
  /** Se llama al terminar. Si vino del login, trae la sesión completa. */
  onCompletado: (resultado: { token?: string; usuario?: UsuarioSesion }) => void;
  onCancelar?: () => void;
}

export default function ConfigurarDosPasos({ token, onCompletado, onCancelar }: Props) {
  const [config, setConfig] = useState<ConfiguracionTotp | null>(null);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<{ codigos_respaldo: string[]; token?: string; usuario?: UsuarioSesion } | null>(null);

  // Paso 1: pedir al backend el secreto + QR
  useEffect(() => {
    let activo = true;
    configurarSegundoFactor(token)
      .then((c) => activo && setConfig(c))
      .catch((err) => activo && setError(mensajeDeError(err, "No fue posible generar el código QR.")));
    return () => {
      activo = false;
    };
  }, [token]);

  // Paso 2: confirmar con el primer código
  const activar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      setResultado(await activarSegundoFactor(codigo, token));
    } catch (err) {
      setError(mensajeDeError(err, "El código no es válido."));
      setCodigo("");
    } finally {
      setCargando(false);
    }
  };

  // Paso 3: códigos de respaldo
  if (resultado) {
    return (
      <CodigosRespaldo
        codigos={resultado.codigos_respaldo}
        onContinuar={() => onCompletado({ token: resultado.token, usuario: resultado.usuario })}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 text-center">
        Escanea el código con Google Authenticator, Microsoft Authenticator o Authy y escribe el código de 6 dígitos que aparece.
      </p>

      <div className="flex flex-col items-center gap-3">
        {config ? (
          <>
            <img
              src={config.qr_data_url}
              alt="Código QR para la app autenticadora"
              className="w-40 h-40 rounded-xl border border-slate-200 bg-white p-2"
            />
            <details className="text-xs text-slate-500 text-center">
              <summary className="cursor-pointer font-semibold">¿No puedes escanear? Escribe esta clave</summary>
              <code className="block mt-2 font-mono text-sm text-slate-800 tracking-wider select-all">
                {config.secreto_manual}
              </code>
            </details>
          </>
        ) : (
          !error && <div className="w-40 h-40 rounded-xl bg-slate-100 animate-pulse" />
        )}
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm border border-red-100/50 text-center font-medium">
          {error}
        </div>
      )}

      <form onSubmit={activar} className="space-y-3">
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className="block w-full text-center tracking-[0.5em] font-mono text-2xl py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none"
        />
        <button
          type="submit"
          disabled={cargando || !config || codigo.length !== 6}
          className="w-full py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {cargando ? "Verificando..." : "Activar verificación en dos pasos"}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="w-full py-2 text-sm font-semibold text-slate-500 hover:text-slate-700">
            Cancelar
          </button>
        )}
      </form>
    </div>
  );
}
