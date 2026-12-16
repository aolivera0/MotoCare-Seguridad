/**
 * ============================================================================
 *  RNF-01 · Gestión segura de secretos y configuración
 * ============================================================================
 *
 *  Punto ÚNICO de lectura de variables de entorno del backend.
 *
 *  Antes de este módulo, cada archivo leía `process.env.X || 'valor_por_defecto'`.
 *  Si el .env no existía, el servidor arrancaba firmando los JWT con
 *  'fallback_secret' (debilidad H-02): cualquiera que leyera el repositorio podía
 *  fabricar un token de Administrador.
 *
 *  Ahora:
 *   1. Todas las variables se validan con un esquema Zod al importar el módulo.
 *   2. Si falta un secreto, es demasiado corto, es un valor por defecto conocido
 *      o se repite entre dos usos distintos, el proceso TERMINA (exit code 1)
 *      con un mensaje explícito, ANTES de abrir el puerto HTTP.
 *   3. El resto del código importa `config` (objeto congelado) y nunca vuelve a
 *      tocar `process.env` directamente.
 *
 *  Los secretos se generan con `npm run secrets:generate`
 *  (scripts/generate-secrets.ts → crypto.randomBytes(32) = 256 bits).
 * ============================================================================
 */
import dotenv from 'dotenv';
import { z } from 'zod';

// Carga backend/.env (si existe). En producción las variables pueden venir
// directamente del orquestador (Docker, systemd, CI) y no hace falta el archivo.
dotenv.config({ quiet: true });

/** Valores inseguros que existieron en versiones anteriores o son típicos de tutoriales. */
const SECRETOS_PROHIBIDOS = new Set([
  'fallback_secret',
  'fallback_reset_secret',
  'secret',
  'changeme',
  'cambiar_esto',
  'motocare_password',
  'TEST-1234567890',
]);

/** 256 bits expresados en hexadecimal = 64 caracteres. */
const HEX_256_BITS = /^[0-9a-f]{64}$/i;

/**
 * Regla para un secreto criptográfico:
 *  - obligatorio,
 *  - exactamente 64 caracteres hexadecimales (32 bytes = 256 bits de entropía
 *    si se generó con crypto.randomBytes),
 *  - distinto de cualquier valor por defecto conocido.
 */
const secreto256 = (nombre: string) =>
  z
    .string({ message: `${nombre} es obligatorio` })
    .refine((v) => !SECRETOS_PROHIBIDOS.has(v), {
      message: `${nombre} usa un valor por defecto conocido; genera uno nuevo`,
    })
    .refine((v) => HEX_256_BITS.test(v), {
      message: `${nombre} debe tener 64 caracteres hexadecimales (256 bits). Usa: npm run secrets:generate`,
    });

const esquemaEntorno = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),

    // --- Base de datos -------------------------------------------------------
    DATABASE_URL: z
      .string({ message: 'DATABASE_URL es obligatorio' })
      .startsWith('postgres', 'DATABASE_URL debe ser una URL postgres://')
      .refine((v) => !v.includes(':motocare_password@'), {
        message: 'DATABASE_URL usa la contraseña por defecto "motocare_password"; cámbiala',
      }),

    // --- Secretos criptográficos (256 bits cada uno, todos distintos) --------
    /** Firma de los JWT de sesión (HS256). */
    JWT_SECRET: secreto256('JWT_SECRET'),
    /** Firma del token temporal de 5 min que se emite entre contraseña y código TOTP (RNF-14). */
    JWT_MFA_SECRET: secreto256('JWT_MFA_SECRET'),
    /** Clave maestra AES-256-GCM para cifrar los secretos TOTP en la base de datos (RNF-14). */
    DATA_ENCRYPTION_KEY: secreto256('DATA_ENCRYPTION_KEY'),
    /** Clave HMAC-SHA256 que encadena el registro de auditoría (RNF-10). */
    AUDIT_HMAC_KEY: secreto256('AUDIT_HMAC_KEY'),

    // --- Parámetros de seguridad (no secretos) ------------------------------
    /** URL pública del frontend: se usa para construir el enlace de recuperación. */
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    /** Orígenes que CORS acepta (RNF-08), separados por coma. Vacío: solo FRONTEND_URL. */
    ALLOWED_ORIGINS: z.string().optional(),
    /** Vida del token de recuperación (RNF-08). 15 min en producción; 1 min para CP-17. */
    RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    /** Roles para los que el segundo factor es OBLIGATORIO (RNF-14). Separados por coma. */
    MFA_REQUIRED_ROLES: z.string().default('Admin'),
    /** Nombre del emisor que verá el usuario en Google Authenticator / Authy. */
    TOTP_ISSUER: z.string().default('MotoCare'),
    /** Rate limiting (RNF-07): peticiones por IP y por ventana a los endpoints de autenticación. */
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(5),
    /** Rate limiting: peticiones por IP y por ventana al resto de la API. */
    RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().min(1).default(100),
    /** Duración de la ventana del rate limiting, en minutos. */
    RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    /**
     * Proxies inversos propios delante del backend (0 = ninguno). Con 0 la IP del cliente es
     * la de la conexión y X-Forwarded-For se ignora; con N se confía en los N últimos saltos.
     */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /** Clave secreta de Cloudflare Turnstile (RNF-01 · CAPTCHA). Vacía: verificación omitida. */
    TURNSTILE_SECRET: z.string().optional(),

    // --- Servicios externos (opcionales: sin ellos se usa modo simulación) ----
    SENDGRID_API_KEY: z.string().optional(),
    SENDGRID_FROM: z.string().email().default('motocarenotificaciones@gmail.com'),
    MP_ACCESS_TOKEN: z.string().optional(),
    AWS_REGION: z.string().default('us-east-2'),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    AWS_S3_BUCKET_NAME: z.string().optional(),
  })
  // Separación de claves: un mismo valor no puede servir para dos propósitos.
  // Si se reutilizara JWT_SECRET como JWT_MFA_SECRET, el token temporal de 2FA
  // sería aceptado como token de sesión y el segundo factor quedaría anulado.
  .superRefine((env, ctx) => {
    const usados = [env.JWT_SECRET, env.JWT_MFA_SECRET, env.DATA_ENCRYPTION_KEY, env.AUDIT_HMAC_KEY];
    if (new Set(usados.map((s) => s?.toLowerCase())).size !== usados.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET, JWT_MFA_SECRET, DATA_ENCRYPTION_KEY y AUDIT_HMAC_KEY deben ser distintos entre sí',
      });
    }
    // Sin TURNSTILE_SECRET el CAPTCHA se omite (pensado para desarrollo local). En producción
    // eso dejaría el login sin protección anti-bot sin que nadie lo note, así que no se arranca.
    if (env.NODE_ENV === 'production' && !env.TURNSTILE_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['TURNSTILE_SECRET'],
        message: 'es obligatorio en producción: sin él el CAPTCHA del login, el registro y la recuperación no se verifica',
      });
    }
  });

const resultado = esquemaEntorno.safeParse(process.env);

if (!resultado.success) {
  // Mensaje explícito para el operador. NUNCA se imprimen los valores, solo los nombres.
  console.error('\n❌ [CONFIG] El backend no puede arrancar: configuración insegura o incompleta.');
  for (const issue of resultado.error.issues) {
    console.error(`   • ${issue.path.join('.') || '(entorno)'}: ${issue.message}`);
  }
  console.error('   → Copia backend/.env.example a backend/.env y ejecuta: npm run secrets:generate\n');
  process.exit(1);
}

const env = resultado.data;

/**
 * Configuración validada e inmutable. Es lo ÚNICO que el resto del backend
 * debe usar para leer parámetros o secretos.
 */
export const config = Object.freeze({
  ...env,
  isProduction: env.NODE_ENV === 'production',
  mfaRequiredRoles: env.MFA_REQUIRED_ROLES.split(',').map((r) => r.trim()).filter(Boolean),
  /** Clave de cifrado como Buffer de 32 bytes, lista para crypto.createCipheriv. */
  dataEncryptionKey: Buffer.from(env.DATA_ENCRYPTION_KEY, 'hex'),
  /** Lista blanca de CORS: ALLOWED_ORIGINS o, si no se define, el FRONTEND_URL. */
  allowedOrigins: (env.ALLOWED_ORIGINS || env.FRONTEND_URL).split(',').map((o) => o.trim()).filter(Boolean),
  /** Clave HMAC del registro de auditoría como Buffer de 32 bytes (RNF-10). */
  auditHmacKey: Buffer.from(env.AUDIT_HMAC_KEY, 'hex'),
});

export type AppConfig = typeof config;
