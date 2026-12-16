import sgMail from '@sendgrid/mail';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env'; // RNF-01: configuración centralizada

// Configurar API Key de SendGrid
if (config.SENDGRID_API_KEY) {
    sgMail.setApiKey(config.SENDGRID_API_KEY);
}

/** Escapa caracteres HTML para que un nombre como <script> no se interprete en el correo. */
const escaparHtml = (texto: string) =>
    texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/**
 * Carpeta de "bandeja simulada" para desarrollo (backend/.mail-outbox, ignorada por git).
 * Cuando no hay SendGrid configurado, el correo se escribe como archivo .html aquí
 * en lugar de imprimirse en consola: así el enlace con el token NO queda en los logs
 * (CP-06) ni en la respuesta HTTP (H-01), pero el desarrollador puede abrirlo.
 */
const OUTBOX_DIR = path.resolve(__dirname, '..', '..', '.mail-outbox');

export class MailService {
    /**
     * RNF-08: envía el enlace de recuperación ÚNICAMENTE por correo.
     * - No devuelve el enlace (antes se reenviaba al frontend como preview_url).
     * - No imprime el enlace ni el token en consola.
     */
    static async enviarRecuperacionPassword(
        correo: string,
        nombre: string,
        enlace: string,
        minutosVigencia: number
    ): Promise<void> {
        const nombreSeguro = escaparHtml(nombre);
        const asunto = 'Recuperación de contraseña - MotoCare';
        const text = `Hola ${nombre},\n\nHaz clic en el siguiente enlace para restablecer tu contraseña:\n${enlace}\n\nEl enlace sirve una sola vez y vence en ${minutosVigencia} minutos.\nSi no solicitaste este cambio, ignora este correo: tu contraseña no cambiará.`;
        const html = `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #0066B1;">MotoCare</h2>
                    <p>Hola <strong>${nombreSeguro}</strong>,</p>
                    <p>Haz clic en el botón de abajo para restablecer tu contraseña:</p>
                    <a href="${enlace}" style="display: inline-block; padding: 10px 20px; background-color: #0066B1; color: white; text-decoration: none; border-radius: 5px;">Restablecer Contraseña</a>
                    <p style="margin-top: 20px; font-size: 12px; color: #777;">El enlace sirve una sola vez y vence en ${minutosVigencia} minutos. Si no solicitaste este cambio, ignora este correo: tu contraseña no cambiará.</p>
                </div>
            `;

        if (!config.SENDGRID_API_KEY) {
            if (config.isProduction) {
                console.error('[MAIL] SENDGRID_API_KEY no configurada: el correo de recuperación no se envió.');
                return;
            }
            // Desarrollo: bandeja simulada en disco (permisos 0600, fuera de git).
            fs.mkdirSync(OUTBOX_DIR, { recursive: true, mode: 0o700 });
            const archivo = path.join(OUTBOX_DIR, `${Date.now()}-recuperacion.html`);
            fs.writeFileSync(archivo, `<!-- Para: ${escaparHtml(correo)} | ${asunto} -->\n${html}`, { mode: 0o600 });
            console.warn(`[MAIL] SendGrid no configurado. Correo de recuperación guardado en backend/.mail-outbox/ (${path.basename(archivo)})`);
            return;
        }

        try {
            await sgMail.send({ to: correo, from: config.SENDGRID_FROM, subject: asunto, text, html });
            console.log('[MAIL] Correo de recuperación enviado vía SendGrid');
        } catch (error: any) {
            // Solo el código de error: el cuerpo de la petición contiene el enlace.
            console.error('[MAIL] Error enviando correo de recuperación vía SendGrid:', error?.code ?? error?.message);
        }
    }

    static async enviarAlertaMantenimiento(
        correo: string,
        nombre: string,
        descripcion: string
    ) {
        console.log("\n=========================================");
        console.log(`📧 INTENTANDO ENVIAR CORREO (SENDGRID)`);
        console.log(`=========================================`);
        console.log(`Para: ${correo}`);
        console.log(`Asunto: Alerta de mantenimiento - MotoCare`);
        console.log(`Mensaje: Hola ${nombre}, ${descripcion}`);
        console.log("=========================================\n");

        if (!config.SENDGRID_API_KEY) {
            console.warn("⚠️ API KEY de SendGrid no encontrada. Simulando envío...");
            return;
        }

        const msg = {
            to: correo,
            from: config.SENDGRID_FROM, // Remitente verificado en SendGrid (SENDGRID_FROM en .env)
            subject: 'Alerta de mantenimiento - MotoCare',
            text: `Hola ${nombre},\n\n${descripcion}`,
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #0066B1;">MotoCare - Mantenimiento PRO</h2>
                    <p>Hola <strong>${nombre}</strong>,</p>
                    <p>Tenemos un aviso importante sobre tu motocicleta:</p>
                    <div style="padding: 15px; border-left: 4px solid #0066B1; background-color: #f9f9f9;">
                        ${descripcion}
                    </div>
                    <p style="margin-top: 20px; font-size: 12px; color: #777;">Ingresa a tu garaje en MotoCare para más detalles.</p>
                </div>
            `,
        };

        try {
            await sgMail.send(msg);
            console.log("✅ Correo de mantenimiento enviado exitosamente vía SendGrid");
        } catch (error) {
            console.error("❌ Error enviando correo vía SendGrid:", error);
            if ((error as any).response) {
                console.error((error as any).response.body);
            }
        }
    }
}
