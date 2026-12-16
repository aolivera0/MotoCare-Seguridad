/**
 * RNF-14 · Muestra los 10 códigos de respaldo UNA sola vez.
 * El backend solo guarda su HMAC: si el usuario los pierde, debe generar otros.
 * El usuario debe confirmar que los guardó antes de continuar.
 */
import { useState } from "react";

interface Props {
  codigos: string[];
  onContinuar: () => void;
}

export default function CodigosRespaldo({ codigos, onContinuar }: Props) {
  const [confirmado, setConfirmado] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const texto = `Códigos de respaldo de MotoCare (cada uno sirve una sola vez)\n\n${codigos.join("\n")}\n`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      /* el navegador puede bloquear el portapapeles; queda la descarga */
    }
  };

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([texto], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "motocare-codigos-respaldo.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-sm">
        Guarda estos códigos en un lugar seguro. Te permiten entrar si pierdes el teléfono.
        <strong> Cada uno funciona una sola vez y no se volverán a mostrar.</strong>
      </div>

      <ul className="grid grid-cols-2 gap-2 font-mono text-sm text-center">
        {codigos.map((c) => (
          <li key={c} className="py-2 rounded-lg bg-slate-50 border border-slate-200 select-all">
            {c}
          </li>
        ))}
      </ul>

      <div className="flex gap-2">
        <button type="button" onClick={copiar} className="flex-1 py-2 rounded-lg border border-slate-300 text-sm font-semibold hover:bg-slate-50">
          {copiado ? "Copiados ✓" : "Copiar"}
        </button>
        <button type="button" onClick={descargar} className="flex-1 py-2 rounded-lg border border-slate-300 text-sm font-semibold hover:bg-slate-50">
          Descargar .txt
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
        <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} className="h-4 w-4" />
        Ya guardé mis códigos de respaldo
      </label>

      <button
        type="button"
        disabled={!confirmado}
        onClick={onContinuar}
        className="w-full py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        Continuar
      </button>
    </div>
  );
}
