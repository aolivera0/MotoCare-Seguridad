/** Utilidades compartidas por las pruebas de seguridad. */
import request, { Response } from 'supertest';
import { Pool } from 'pg';
import app from '../src/app';
import { pool as poolApp } from '../src/utils/db';

export const api = () => request(app);

/** Conexión directa a la BD de pruebas (superusuario), para preparar datos y revisar resultados. */
export const bd = new Pool({ connectionString: process.env.DATABASE_URL });

/** Cuentas del seed (ver credenciales.txt). */
export const CUENTAS = {
  admin: { correo: 'admin@motocare.com', password: 'admin123' },
  vendedor: { correo: 'carlos@motocare.com', password: 'admin123' },
  comprador: { correo: 'maria@motocare.com', password: 'admin123' },
} as const;

export const CLAVE_VALIDA = 'ClaveSegura#2026';
export const DIRECCION = 'Calle 45 # 12-30, Bogotá, Colombia. Tel: 3001234567';

/** Inicia sesión por la API y devuelve el JWT. */
export async function login(cuenta: { correo: string; password: string }, userAgent = 'motocare-test') {
  const res = await api().post('/api/auth/login').set('User-Agent', userAgent).send(cuenta);
  if (res.status !== 200) {
    throw new Error(`No se pudo iniciar sesión con ${cuenta.correo}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.token as string;
}

export async function idUsuario(correo: string): Promise<number> {
  const r = await bd.query('SELECT id_usuario FROM "Usuario" WHERE correo = $1', [correo]);
  return r.rows[0].id_usuario;
}

/** Sufijo único para correos y nombres creados en cada ejecución. */
export const unico = () => `${Date.now()}${Math.floor(Math.random() * 10000)}`;

/** Recorta los textos muy largos para que la salida de Jest se pueda leer. */
const recortar = (valor: unknown): unknown => {
  if (typeof valor === 'string' && valor.length > 120) return `${valor.slice(0, 60)}… (${valor.length} caracteres)`;
  if (Array.isArray(valor)) return valor.map(recortar);
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, recortar(v)]));
  }
  return valor;
};

/** Código y cuerpo de una respuesta, con los textos largos recortados. */
export const resumen = (res: Response) => ({ estado: res.status, cuerpo: recortar(res.body) });

/**
 * Comprueba el código HTTP. Si no coincide, Jest imprime el código y el cuerpo
 * recibidos: eso queda como evidencia de lo que el sistema respondía "antes".
 */
export function esperarEstado(res: Response, codigo: number) {
  expect(resumen(res)).toEqual(expect.objectContaining({ estado: codigo }));
}

export async function cerrarConexiones() {
  await bd.end();
  await poolApp.end();
}
