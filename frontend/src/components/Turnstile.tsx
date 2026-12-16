import { useEffect, useRef } from 'react';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
const SCRIPT_ID = 'cf-turnstile-script';

// Site key de Turnstile. Si está vacía, el widget NO se renderiza (soft-bypass en dev).
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
    };
  }
}

let cargaScript: Promise<void> | null = null;

/**
 * Carga el script de Turnstile una sola vez. Todas las llamadas esperan la misma promesa:
 * antes, si la etiqueta ya existía se resolvía de inmediato aunque el script siguiera
 * descargándose, y el widget no se dibujaba (pasaba siempre en desarrollo con StrictMode,
 * y en producción al cambiar de página antes de que terminara la descarga).
 */
function cargarScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!cargaScript) {
    cargaScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        cargaScript = null; // permite reintentar al volver a montar el widget
        script.remove();
        reject(new Error('No se pudo cargar Cloudflare Turnstile'));
      };
      document.head.appendChild(script);
    });
  }
  return cargaScript;
}

interface TurnstileProps {
  /** Se llama con el token cuando el usuario resuelve el desafío. */
  onVerify: (token: string) => void;
}

/**
 * Renderiza el widget de Cloudflare Turnstile.
 * Si VITE_TURNSTILE_SITE_KEY está vacía, no renderiza nada (dev sin llaves).
 *
 * Cada token sirve para UNA verificación en el servidor. Tras enviar un formulario, la página
 * debe descartar el token y montar un widget nuevo (cambiando su `key`) para obtener otro.
 */
export default function Turnstile({ onVerify }: TurnstileProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!SITE_KEY) {
      return; // Soft-bypass: sin site key no mostramos el widget.
    }

    let cancelado = false;

    cargarScript().then(() => {
      if (cancelado || !containerRef.current || !window.turnstile) {
        return;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        callback: (token: string) => onVerify(token),
        // Un token caducado (5 min) o un error del widget ya no sirven: se descarta el anterior.
        'expired-callback': () => onVerify(''),
        'error-callback': () => onVerify(''),
      });
    }).catch((error) => console.error('[Turnstile]', error.message));

    return () => {
      cancelado = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [onVerify]);

  if (!SITE_KEY) {
    return null;
  }

  return <div ref={containerRef} className="flex justify-center my-2" />;
}
