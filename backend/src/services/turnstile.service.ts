import axios from 'axios';

/**
 * Servicio de verificación de Cloudflare Turnstile (CAPTCHA).
 *
 * Valida el token generado por el widget del frontend contra el endpoint
 * oficial "siteverify" de Cloudflare.
 *
 * Soft-bypass: si la variable de entorno TURNSTILE_SECRET está vacía o no
 * definida (típico en desarrollo local), la verificación se omite y se deja
 * un aviso en consola. Esto permite que el equipo trabaje en local sin
 * necesidad de dar de alta llaves reales de Cloudflare.
 */
const SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

interface SiteVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
  cdata?: string;
}

export class TurnstileService {
  /**
   * Verifica un token de Turnstile.
   *
   * @param token   Token recibido del widget (cf-turnstile-response).
   * @param remoteIp IP del cliente (opcional, recomendado por Cloudflare).
   * @throws Error('CAPTCHA requerido') si está activo y no llega token.
   * @throws Error('Verificación de CAPTCHA fallida') si Cloudflare lo rechaza.
   */
  static async verify(token?: string, remoteIp?: string): Promise<void> {
    const secret = process.env.TURNSTILE_SECRET;

    // Soft-bypass: sin secret configurado no verificamos (modo desarrollo).
    if (!secret) {
      console.warn(
        '[Turnstile] TURNSTILE_SECRET no está configurado. Se omite la verificación de CAPTCHA (soft-bypass de desarrollo).'
      );
      return;
    }

    if (!token) {
      throw new Error('CAPTCHA requerido');
    }

    try {
      const params = new URLSearchParams();
      params.append('secret', secret);
      params.append('response', token);
      if (remoteIp) {
        params.append('remoteip', remoteIp);
      }

      const { data } = await axios.post<SiteVerifyResponse>(
        SITEVERIFY_URL,
        params,
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      );

      if (!data.success) {
        console.warn(
          '[Turnstile] Verificación rechazada por Cloudflare:',
          data['error-codes']
        );
        throw new Error('Verificación de CAPTCHA fallida');
      }
    } catch (error: any) {
      // Si el error ya es uno de los nuestros, lo propagamos tal cual.
      if (error instanceof Error && error.message === 'Verificación de CAPTCHA fallida') {
        throw error;
      }
      // Error de red/HTTP contra Cloudflare: no bloqueamos al usuario por un
      // fallo del servicio externo, pero lo registramos para diagnóstico.
      console.error('[Turnstile] Error al contactar siteverify:', error?.message || error);
      throw new Error('Verificación de CAPTCHA fallida');
    }
  }
}
