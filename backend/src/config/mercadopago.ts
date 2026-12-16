import { MercadoPagoConfig } from "mercadopago";
import { config } from "./env"; // RNF-01: configuración centralizada y validada

// El token de MercadoPago es opcional: si no existe, pedidos.service usa modo simulación.
export const mpClient = new MercadoPagoConfig({
    accessToken: config.MP_ACCESS_TOKEN ?? "",
});
