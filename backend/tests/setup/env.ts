/**
 * Variables de entorno para las pruebas. Se cargan antes de importar la aplicación.
 * dotenv no sobrescribe variables ya definidas, así que estos valores ganan sobre un .env local.
 * Los secretos de aquí son solo para pruebas: nunca se usan en desarrollo ni en producción.
 */
import { TEST_DATABASE_URL } from './config';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_QUIET = 'true';
process.env.DATABASE_URL = TEST_DATABASE_URL;
// Secretos de 256 bits en hexadecimal, distintos entre sí (config/env.ts lo exige). Solo para pruebas.
process.env.JWT_SECRET = '6a77742d7365736e2d736f6c6f2d706172612d707275656261732d3230323601';
process.env.JWT_MFA_SECRET = '6a77742d6d66612d2d736f6c6f2d706172612d707275656261732d3230323602';
process.env.DATA_ENCRYPTION_KEY = '6369667261646f2d736f6c6f2d706172612d707275656261732d323032363033';
// Clave HMAC de la auditoría (RNF-10).
process.env.AUDIT_HMAC_KEY = '6d6f746f636172652d61756469746f7269612d707275656261732d3230323621';
// El 2FA obligatorio del administrador (RNF-03) tiene sus propias pruebas (npm run test:security);
// aquí se desactiva para que estas pruebas puedan iniciar sesión como administrador en un paso.
process.env.MFA_REQUIRED_ROLES = '';
// Todas las peticiones de Jest llegan desde la misma IP: el rate limiting se sube aquí y se
// prueba aparte en rnf-rate-limit.test.ts. Sin TURNSTILE_SECRET el CAPTCHA no se exige.
process.env.RATE_LIMIT_AUTH_MAX = '100000';
process.env.RATE_LIMIT_GLOBAL_MAX = '100000';
process.env.TURNSTILE_SECRET = '';

// Servicios externos desactivados: MercadoPago en modo demo, sin correo real y sin S3.
process.env.MP_ACCESS_TOKEN = '';
process.env.SENDGRID_API_KEY = '';
process.env.AWS_ACCESS_KEY_ID = '';
process.env.AWS_SECRET_ACCESS_KEY = '';
process.env.AWS_S3_BUCKET_NAME = '';
