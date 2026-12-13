/**
 * Variables de entorno para las pruebas. Se cargan antes de importar la aplicación.
 * dotenv no sobrescribe variables ya definidas, así que estos valores ganan sobre un .env local.
 * Los secretos de aquí son solo para pruebas: nunca se usan en desarrollo ni en producción.
 */
import { TEST_DATABASE_URL } from './config';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_QUIET = 'true';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = 'jwt-secreto-solo-para-pruebas-0123456789abcdef0123456789';
process.env.JWT_RESET_SECRET = 'reset-secreto-solo-para-pruebas-0123456789abcdef012345';
// Clave HMAC de la auditoría (RNF-10): 32 bytes en hexadecimal, solo para pruebas.
process.env.AUDIT_HMAC_KEY = '6d6f746f636172652d61756469746f7269612d707275656261732d3230323621';

// Servicios externos desactivados: MercadoPago en modo demo, sin correo real y sin S3.
process.env.MP_ACCESS_TOKEN = '';
process.env.SENDGRID_API_KEY = '';
process.env.AWS_ACCESS_KEY_ID = '';
process.env.AWS_SECRET_ACCESS_KEY = '';
process.env.AWS_S3_BUCKET_NAME = '';
