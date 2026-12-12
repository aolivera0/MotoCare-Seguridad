/**
 * RNF-14 · Página "Seguridad de la cuenta".
 * Permite a cualquier usuario ver el estado de su verificación en dos pasos,
 * activarla, regenerar códigos de respaldo y (si su rol no la exige) desactivarla.
 */
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import ConfigurarDosPasos from "../../components/Seguridad/ConfigurarDosPasos";
import CodigosRespaldo from "../../components/Seguridad/CodigosRespaldo";
import {
  desactivarSegundoFactor,
  estadoSegundoFactor,
  mensajeDeError,
  regenerarCodigosRespaldo,
  type EstadoTotp,
} from "../../services/auth.service";

type Vista = "resumen" | "activar" | "desactivar" | "regenerar" | "codigos";

const inputClase =
  "block w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm";
const botonPrimario =
  "w-full py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60";

export default function Seguridad() {
  const [estado, setEstado] = useState<EstadoTotp | null>(null);
  const [vista, setVista] = useState<Vista>("resumen");
  const [password, setPassword] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigosNuevos, setCodigosNuevos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEstado(await estadoSegundoFactor());
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const irA = (v: Vista) => {
    setVista(v);
    setError("");
    setMensaje("");
    setCodigo("");
    setPassword("");
  };

  /** Acepta código TOTP (6 dígitos) o de respaldo (XXXXX-XXXXX). */
  const segundoFactor = () => (/^\d{6}$/.test(codigo) ? { codigo } : { codigo_respaldo: codigo.trim() });

  const desactivar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      await desactivarSegundoFactor({ password, ...segundoFactor() });
      irA("resumen");
      setMensaje("La verificación en dos pasos quedó desactivada.");
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  };

  const regenerar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      setCodigosNuevos(await regenerarCodigosRespaldo(codigo));
      setVista("codigos");
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-extrabold text-[var(--text-dark)] mb-6">Seguridad de la cuenta</h1>

      <div className="bg-white rounded-2xl border border-[var(--border-color)] shadow-sm p-6 space-y-5">
        {/* Encabezado con el estado actual */}
        <div className="flex items-start gap-3">
          {estado?.habilitado ? (
            <ShieldCheck className="text-green-600 shrink-0" size={28} />
          ) : (
            <ShieldAlert className="text-amber-500 shrink-0" size={28} />
          )}
          <div>
            <h2 className="font-bold text-[var(--text-dark)]">Verificación en dos pasos (TOTP)</h2>
            <p className="text-sm text-slate-500">
              {estado === null
                ? "Cargando..."
                : estado.habilitado
                  ? `Activa. Te quedan ${estado.codigos_respaldo_restantes} códigos de respaldo.`
                  : "Inactiva. Además de tu contraseña, se pedirá un código de tu teléfono al iniciar sesión."}
            </p>
            {estado?.obligatorio && <p className="text-xs text-blue-700 mt-1 font-semibold">Obligatoria para tu rol.</p>}
          </div>
        </div>

        {mensaje && <div className="bg-green-50 text-green-700 border border-green-200 rounded-xl p-3 text-sm">{mensaje}</div>}
        {error && <div className="bg-red-50 text-red-600 border border-red-100 rounded-xl p-3 text-sm">{error}</div>}

        {vista === "resumen" && estado && (
          <div className="flex flex-col gap-2">
            {!estado.habilitado && (
              <button className={botonPrimario} onClick={() => irA("activar")}>
                Activar verificación en dos pasos
              </button>
            )}
            {estado.habilitado && (
              <button className="w-full py-2.5 rounded-xl text-sm font-semibold border border-slate-300 hover:bg-slate-50" onClick={() => irA("regenerar")}>
                Generar nuevos códigos de respaldo
              </button>
            )}
            {estado.habilitado && !estado.obligatorio && (
              <button className="w-full py-2.5 rounded-xl text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50" onClick={() => irA("desactivar")}>
                Desactivar
              </button>
            )}
          </div>
        )}

        {vista === "activar" && (
          <ConfigurarDosPasos
            onCompletado={() => {
              irA("resumen");
              setMensaje("¡Listo! Desde ahora se pedirá el código al iniciar sesión.");
              cargar();
            }}
            onCancelar={() => irA("resumen")}
          />
        )}

        {vista === "desactivar" && (
          <form onSubmit={desactivar} className="space-y-3">
            <p className="text-sm text-slate-600">Confirma con tu contraseña y un código actual.</p>
            <input type="password" required placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClase} />
            <input required placeholder="Código de 6 dígitos o de respaldo" value={codigo} onChange={(e) => setCodigo(e.target.value)} className={inputClase} />
            <button type="submit" disabled={cargando} className="w-full py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60">
              {cargando ? "Desactivando..." : "Desactivar"}
            </button>
            <button type="button" onClick={() => irA("resumen")} className="w-full text-sm text-slate-500">Cancelar</button>
          </form>
        )}

        {vista === "regenerar" && (
          <form onSubmit={regenerar} className="space-y-3">
            <p className="text-sm text-slate-600">Los códigos anteriores dejarán de funcionar. Escribe el código actual de tu app.</p>
            <input required inputMode="numeric" maxLength={6} placeholder="000000" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} className={`${inputClase} text-center font-mono tracking-[0.4em] text-lg`} />
            <button type="submit" disabled={cargando || codigo.length !== 6} className={botonPrimario}>
              {cargando ? "Generando..." : "Generar códigos"}
            </button>
            <button type="button" onClick={() => irA("resumen")} className="w-full text-sm text-slate-500">Cancelar</button>
          </form>
        )}

        {vista === "codigos" && (
          <CodigosRespaldo
            codigos={codigosNuevos}
            onContinuar={() => {
              setCodigosNuevos([]);
              irA("resumen");
              cargar();
            }}
          />
        )}
      </div>
    </div>
  );
}
