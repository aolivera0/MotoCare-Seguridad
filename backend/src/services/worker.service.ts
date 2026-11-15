import cron from "node-cron";
import { db } from "../utils/db";
import { MailService } from "./mail.service";

export class MantenimientoWorker {
  static iniciarWorker() {
    console.log("⚙️ Worker de Mantenimiento PRO inicializado.");

    cron.schedule("0 0 * * *", async () => {
      console.log("🔍 Ejecutando revisión de kilometrajes...");
      await this.revisarMantenimientos();
    });
  }

  static async revisarMantenimientos() {
    try {

      const motos = await db.query(`
        SELECT
            m.id_moto_usuario,
            m.kilometraje_actual,
            u.correo,
            u.nombres,
            u.apellidos
        FROM "MotoUsuario" m
        INNER JOIN "Usuario" u
            ON m.id_usuario = u.id_usuario
      `);

      for (const moto of motos.rows) {

        const KM_ACEITE = 3000;

        const faltanteAceite =
          KM_ACEITE - (moto.kilometraje_actual % KM_ACEITE);

        if (faltanteAceite <= 100) {

          console.log(
            `⚠️ La moto ${moto.id_moto_usuario} está a ${faltanteAceite} km del cambio de aceite.`
          );

          await MailService.enviarAlertaMantenimiento(
            moto.correo,
            moto.nombres,
            `Tu motocicleta está a ${faltanteAceite} km de necesitar un cambio de aceite. Ingresa a MotoCare para adquirir el servicio y mantener tu moto en óptimas condiciones.`
          );

          console.log(`📧 Correo enviado a ${moto.correo}`);
        }

      }

    } catch (error) {
      console.error("❌ Error en el Worker:", error);
    }
  }
}