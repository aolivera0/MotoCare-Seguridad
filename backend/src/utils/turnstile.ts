import axios from 'axios';
import { config } from '../config/env';

const TURNSTILE_VERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

let avisoBypassMostrado = false;

/**
 * Verifica un token de Cloudflare Turnstile contra la API de siteverify.
 *
 * Soft-bypass: si TURNSTILE_SECRET está vacío o no está definido, se OMITE la
 * verificación (devuelve true) y se registra un aviso una sola vez. Esto permite
 * desarrollo local sin llaves. En producción se debe configurar TURNSTILE_SECRET.
 *
 * @param token  Token enviado por el widget del frontend (turnstileToken / cf-turnstile-response).
 * @param remoteip  IP del cliente (opcional, mejora la verificación).
 * @returns true si la verificación pasa o si está en modo bypass; false si falla.
 */
export async function verificarTurnstile(
  token: string | undefined,
  remoteip?: string
): Promise<boolean> {
  const secret = config.TURNSTILE_SECRET;

  // Soft-bypass: sin llave configurada, no verificamos (solo para dev local).
  if (!secret) {
    if (!avisoBypassMostrado) {
      console.warn(
        '[Turnstile] TURNSTILE_SECRET vacío: verificación CAPTCHA omitida (modo dev). Configúralo en producción.'
      );
      avisoBypassMostrado = true;
    }
    return true;
  }

  if (!token) {
    return false;
  }

  try {
    const params = new URLSearchParams();
    params.append('secret', secret);
    params.append('response', token);
    if (remoteip) {
      params.append('remoteip', remoteip);
    }

    const { data } = await axios.post(TURNSTILE_VERIFY_URL, params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 5000,
    });

    return data?.success === true;
  } catch (error) {
    console.error('[Turnstile] Error al verificar el token:', error);
    return false;
  }
}
