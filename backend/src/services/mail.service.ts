import sgMail from '@sendgrid/mail';
import { escapeHtml } from '../utils/html';

// Configurar API Key de SendGrid
if (process.env.SENDGRID_API_KEY) {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

export class MailService {
    static async enviarRecuperacionPassword(
        correo: string,
        nombre: string,
        enlace: string
    ) {
        console.log("\n=========================================");
        console.log(`📧 INTENTANDO ENVIAR CORREO (SENDGRID)`);
        console.log(`=========================================`);
        console.log(`Para: ${correo}`);
        console.log(`Asunto: Recuperación de contraseña - MotoCare`);
        console.log(`Mensaje: Hola ${nombre}, haz clic en el siguiente enlace para restablecer tu contraseña:`);
        console.log(`🔗 Enlace: ${enlace}`);
        console.log("=========================================\n");

        if (!process.env.SENDGRID_API_KEY) {
            console.warn("⚠️ API KEY de SendGrid no encontrada. Simulando envío...");
            return enlace;
        }

        const msg = {
            to: correo,
            from: process.env.SENDGRID_FROM || 'motocarenotificaciones@gmail.com', // Cambia esto por tu remitente verificado en SendGrid
            subject: 'Recuperación de contraseña - MotoCare',
            text: `Hola ${nombre},\n\nHaz clic en el siguiente enlace para restablecer tu contraseña:\n${enlace}\n\nSi no solicitaste este cambio, puedes ignorar este correo.`,
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #0066B1;">MotoCare</h2>
                    <p>Hola <strong>${escapeHtml(nombre)}</strong>,</p>
                    <p>Haz clic en el botón de abajo para restablecer tu contraseña:</p>
                    <a href="${escapeHtml(enlace)}" style="display: inline-block; padding: 10px 20px; background-color: #0066B1; color: white; text-decoration: none; border-radius: 5px;">Restablecer Contraseña</a>
                    <p style="margin-top: 20px; font-size: 12px; color: #777;">Si no solicitaste este cambio, puedes ignorar este correo o el enlace expirará en 1 hora.</p>
                </div>
            `,
        };

        try {
            await sgMail.send(msg);
            console.log("✅ Correo enviado exitosamente vía SendGrid");
        } catch (error) {
            console.error("❌ Error enviando correo vía SendGrid:", error);
            if ((error as any).response) {
                console.error((error as any).response.body);
            }
        }
        
        // Seguimos devolviendo el enlace por si el frontend en modo simulación lo necesita o si hay error al enviar
        return enlace;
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

        if (!process.env.SENDGRID_API_KEY) {
            console.warn("⚠️ API KEY de SendGrid no encontrada. Simulando envío...");
            return;
        }

        const msg = {
            to: correo,
            from: process.env.SENDGRID_FROM || 'motocarenotificaciones@gmail.com', // Cambia esto por tu remitente verificado en SendGrid
            subject: 'Alerta de mantenimiento - MotoCare',
            text: `Hola ${nombre},\n\n${descripcion}`,
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #0066B1;">MotoCare - Mantenimiento PRO</h2>
                    <p>Hola <strong>${escapeHtml(nombre)}</strong>,</p>
                    <p>Tenemos un aviso importante sobre tu motocicleta:</p>
                    <div style="padding: 15px; border-left: 4px solid #0066B1; background-color: #f9f9f9;">
                        ${escapeHtml(descripcion)}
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
