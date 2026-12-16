import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../services/api';

/**
 * RNF-10 · Monitor de seguridad en vivo.
 *
 * Consulta la auditoría cada pocos segundos (solo lo nuevo, con ?desde=<id>) y su
 * integridad. Los contadores cuentan desde que se abrió la página o desde el último
 * reinicio, para que en una demostración empiecen en cero.
 */

interface Evento {
  id: number;
  fecha: string;
  accion: string;
  resultado: 'EXITO' | 'FALLO' | 'DENEGADO';
  id_usuario: number | null;
  correo: string | null;
  recurso: string | null;
  id_recurso: string | null;
  ip: string;
  detalle: Record<string, any> | null;
  hmac: string;
}

interface Integridad {
  integra: boolean;
  total: number;
  primerRegistroInvalido: number | null;
}

const INTERVALO_EVENTOS_MS = 1500;
const INTERVALO_INTEGRIDAD_MS = 4000;
const MAX_EN_PANTALLA = 60;

const TITULOS: Record<string, string> = {
  LOGIN: 'Inicio de sesión',
  REGISTRO: 'Registro de cuenta',
  SOLICITUD_RECUPERACION: 'Solicitud de recuperación de contraseña',
  CAMBIO_PASSWORD: 'Cambio de contraseña',
  CUENTA_BLOQUEADA: 'Cuenta bloqueada por intentos fallidos',
  MFA_VERIFICACION: 'Verificación en dos pasos',
  MFA_ACTIVADO: '2FA activado',
  MFA_DESACTIVADO: '2FA desactivado',
  MFA_CODIGOS_REGENERADOS: 'Códigos de respaldo regenerados',
  TOKEN_INVALIDO: 'Token inválido o sesión revocada',
  LIMITE_EXCEDIDO: 'Límite de peticiones superado',
  ACCESO_DENEGADO: 'Acceso denegado por rol',
  VALIDACION_FALLIDA: 'Entrada rechazada por validación',
  CAMBIO_ESTADO_USUARIO: 'Cambio de estado de usuario',
  PRODUCTO_CREADO: 'Producto creado',
  PRODUCTO_APROBADO: 'Producto aprobado',
  PRODUCTO_ELIMINADO: 'Eliminación de producto',
  PRODUCTO_IMAGEN: 'Imagen de producto',
  PEDIDO_CREADO: 'Pedido creado',
  PAGO_CONFIRMADO: 'Pago confirmado',
};

const ESTILO_RESULTADO = {
  EXITO: { etiqueta: 'Permitido', fila: 'border-l-emerald-500', insignia: 'bg-emerald-50 text-emerald-700' },
  FALLO: { etiqueta: 'Fallido', fila: 'border-l-amber-500', insignia: 'bg-amber-50 text-amber-700' },
  DENEGADO: { etiqueta: 'Bloqueado', fila: 'border-l-red-500', insignia: 'bg-red-50 text-red-700' },
} as const;

/** El bloqueo de una cuenta se registra como EXITO (se aplicó), pero en pantalla es una defensa, no un acceso. */
const ESTILO_DEFENSA = { etiqueta: 'Defensa activada', fila: 'border-l-violet-500', insignia: 'bg-violet-50 text-violet-700' };
const estiloDe = (e: Evento) => (e.accion === 'CUENTA_BLOQUEADA' ? ESTILO_DEFENSA : ESTILO_RESULTADO[e.resultado] ?? ESTILO_RESULTADO.FALLO);

/** Tarjetas de contadores: cada una dice qué eventos cuenta. */
const CONTADORES: { clave: string; titulo: string; cuenta: (e: Evento) => boolean }[] = [
  { clave: 'login', titulo: 'Logins fallidos', cuenta: (e) => e.accion === 'LOGIN' && e.resultado === 'FALLO' },
  { clave: 'bloqueos', titulo: 'Cuentas bloqueadas', cuenta: (e) => e.accion === 'CUENTA_BLOQUEADA' },
  { clave: 'limites', titulo: 'Límites superados', cuenta: (e) => e.accion === 'LIMITE_EXCEDIDO' },
  { clave: 'captcha', titulo: 'CAPTCHA rechazados', cuenta: (e) => String(e.detalle?.motivo ?? '').includes('anti-bot') },
  { clave: 'entradas', titulo: 'Entradas rechazadas', cuenta: (e) => e.accion === 'VALIDACION_FALLIDA' },
  {
    clave: 'accesos',
    titulo: 'Accesos denegados',
    cuenta: (e) => e.resultado === 'DENEGADO' && ['ACCESO_DENEGADO', 'TOKEN_INVALIDO', 'PRODUCTO_ELIMINADO'].includes(e.accion),
  },
];

const ip = (valor: string) => valor.replace(/^::ffff:/, '');
const hora = (fecha: string) => new Date(fecha).toLocaleTimeString('es-CO', { hour12: false });

/** Explicación corta del evento a partir de su detalle (nunca trae contraseñas ni tokens). */
function descripcion(e: Evento): string {
  const d = e.detalle ?? {};
  if (e.accion === 'CUENTA_BLOQUEADA') return `${d.intentos ?? 5} intentos fallidos · bloqueada ${d.minutos ?? 15} min`;
  if (e.accion === 'LIMITE_EXCEDIDO') return `Limitador ${d.limitador}: más de ${d.limite} peticiones en ${d.ventana_minutos ?? 1} min`;
  if (e.accion === 'VALIDACION_FALLIDA') return `Campos: ${(d.campos ?? []).join(', ')}`;
  if (e.accion === 'ACCESO_DENEGADO') return `Rol ${d.rol} intentó una ruta de ${(d.rolesPermitidos ?? []).join(', ')}`;
  if (e.accion === 'PRODUCTO_ELIMINADO' && e.resultado === 'DENEGADO') return `Producto #${e.id_recurso} de otro vendedor`;
  if (d.motivo) return String(d.motivo);
  if (d.sesion) return `Sesión: ${d.sesion}`;
  return e.id_recurso ? `Recurso #${e.id_recurso}` : '';
}

export default function MonitorSeguridad() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [integridad, setIntegridad] = useState<Integridad | null>(null);
  const [conteos, setConteos] = useState<Record<string, number>>({});
  const [nuevos, setNuevos] = useState<Set<number>>(new Set());
  const [enVivo, setEnVivo] = useState(true);
  const [error, setError] = useState('');
  const ultimoId = useRef<number | undefined>(undefined);

  const contar = useCallback((lista: Evento[]) => {
    setConteos((previos) => {
      const siguientes = { ...previos };
      for (const e of lista) for (const c of CONTADORES) if (c.cuenta(e)) siguientes[c.clave] = (siguientes[c.clave] ?? 0) + 1;
      return siguientes;
    });
  }, []);

  // Eventos: la primera consulta trae el historial reciente (no cuenta); después, solo lo nuevo.
  useEffect(() => {
    if (!enVivo) return;
    let activo = true;
    let temporizador: ReturnType<typeof setTimeout>;

    const consultar = async () => {
      try {
        const primera = ultimoId.current === undefined;
        const { data } = await api.get('/admin/auditoria', {
          params: primera ? { limite: 30 } : { desde: ultimoId.current, limite: 200 },
        });
        const lista: Evento[] = data.data;
        if (!activo) return;
        if (lista.length > 0) {
          ultimoId.current = lista[lista.length - 1].id;
          setEventos((previos) => [...lista.reverse(), ...previos].slice(0, MAX_EN_PANTALLA));
          if (!primera) {
            contar(lista);
            setNuevos(new Set(lista.map((e) => e.id)));
          }
        } else if (primera) {
          ultimoId.current = 0;
        }
        setError('');
      } catch (err: any) {
        if (activo) setError(err.message || 'No se pudo consultar la auditoría.');
      } finally {
        if (activo) temporizador = setTimeout(consultar, INTERVALO_EVENTOS_MS);
      }
    };
    consultar();
    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, [enVivo, contar]);

  // Integridad de la cadena HMAC.
  useEffect(() => {
    if (!enVivo) return;
    let activo = true;
    let temporizador: ReturnType<typeof setTimeout>;
    const verificar = async () => {
      try {
        const { data } = await api.get('/admin/auditoria/verificar');
        if (activo) setIntegridad(data.data);
      } catch {
        /* el error ya se muestra desde la consulta de eventos */
      } finally {
        if (activo) temporizador = setTimeout(verificar, INTERVALO_INTEGRIDAD_MS);
      }
    };
    verificar();
    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, [enVivo]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in-up">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monitor de seguridad</h1>
          <p className="text-[var(--text-muted)] mt-1">Eventos de la auditoría en tiempo real</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-2 text-sm font-medium ${enVivo ? 'text-red-600' : 'text-[var(--text-muted)]'}`}>
            <span className={`h-2.5 w-2.5 rounded-full ${enVivo ? 'bg-red-600 animate-pulse' : 'bg-gray-400'}`} />
            {enVivo ? 'En vivo' : 'En pausa'}
          </span>
          <button
            onClick={() => setEnVivo((v) => !v)}
            className="px-4 py-2 rounded-lg border border-[var(--border-color)] text-sm font-medium hover:bg-slate-50"
          >
            {enVivo ? 'Pausar' : 'Reanudar'}
          </button>
          <button
            onClick={() => setConteos({})}
            className="px-4 py-2 rounded-lg bg-black text-white text-sm font-medium hover:bg-[var(--accent-hover)]"
          >
            Reiniciar contadores
          </button>
        </div>
      </div>

      {/* Integridad de la cadena HMAC */}
      <div
        className={`mb-6 rounded-xl border p-5 flex flex-wrap items-center justify-between gap-3 transition-colors duration-500 ${
          integridad === null
            ? 'border-[var(--border-color)] bg-white'
            : integridad.integra
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-red-500 bg-red-100 monitor-alerta'
        }`}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Integridad del registro (cadena HMAC-SHA256)</p>
          <p className={`text-xl font-bold mt-1 ${integridad && !integridad.integra ? 'text-red-700' : 'text-emerald-700'}`}>
            {integridad === null
              ? 'Verificando…'
              : integridad.integra
                ? `Íntegra · ${integridad.total} registros verificados`
                : `ALTERADA · el registro #${integridad.primerRegistroInvalido} no coincide con su HMAC`}
            {integridad && !integridad.integra && (
              <span className="block text-sm font-medium mt-1">
                Lo que muestra la tabla de abajo es lo que se registró en su momento; en la base de datos ese registro ya fue cambiado.
              </span>
            )}
          </p>
        </div>
        <p className="text-sm text-[var(--text-muted)] max-w-md">
          Cada registro firma al anterior con una clave que no está en la base de datos: cambiar o borrar uno rompe la cadena.
        </p>
      </div>

      {/* Contadores */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        {CONTADORES.map((c) => (
          <div key={c.clave} className="bg-white rounded-xl border border-[var(--border-color)] p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{c.titulo}</p>
            <p key={conteos[c.clave] ?? 0} className={`text-4xl font-bold mt-2 ${(conteos[c.clave] ?? 0) > 0 ? 'text-red-600 animate-scale-up' : 'text-gray-300'}`}>
              {conteos[c.clave] ?? 0}
            </p>
          </div>
        ))}
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-red-700 text-sm">{error}</div>}

      {/* Eventos */}
      <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
        <div className="grid grid-cols-[3.5rem_5.5rem_1fr_9rem_9rem] gap-3 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-color)]">
          <span>Nº</span>
          <span>Hora</span>
          <span>Evento</span>
          <span>Resultado</span>
          <span>IP de origen</span>
        </div>
        {eventos.length === 0 && <p className="px-4 py-8 text-center text-[var(--text-muted)]">Todavía no hay eventos.</p>}
        <ul>
          {eventos.map((e) => {
            const estilo = estiloDe(e);
            const alterado = integridad?.primerRegistroInvalido === e.id;
            return (
              <li
                key={e.id}
                className={`grid grid-cols-[3.5rem_5.5rem_1fr_9rem_9rem] gap-3 items-center px-4 py-3 border-b border-[var(--border-color)] border-l-4 ${estilo.fila} ${
                  alterado ? 'bg-red-50 monitor-alerta' : nuevos.has(e.id) ? 'monitor-nuevo' : ''
                }`}
              >
                <span className={`font-mono text-sm font-semibold ${alterado ? 'text-red-700' : 'text-[var(--text-muted)]'}`}>#{e.id}</span>
                <span className="font-mono text-sm text-[var(--text-muted)]">{hora(e.fecha)}</span>
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    {TITULOS[e.accion] ?? e.accion}
                    {e.correo && <span className="font-normal text-[var(--text-muted)]"> · {e.correo}</span>}
                  </p>
                  <p className="text-sm text-[var(--text-muted)] truncate">
                    {descripcion(e)}
                    {e.recurso && <span className="font-mono text-xs ml-2 opacity-70">{e.recurso}</span>}
                  </p>
                </div>
                <span className={`justify-self-start px-2.5 py-1 rounded-full text-xs font-semibold ${alterado ? 'bg-red-600 text-white' : estilo.insignia}`}>
                  {alterado ? 'Alterado en la BD' : estilo.etiqueta}
                </span>
                <span className="font-mono text-sm">{ip(e.ip)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
