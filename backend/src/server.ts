// RNF-01: este import va PRIMERO. Valida el entorno y, si falta un secreto,
// termina el proceso antes de cargar el resto de la aplicación o abrir el puerto.
import { config } from './config/env';
import app from './app';
// RNF-10: AUDIT_HMAC_KEY también se valida en config/env.ts. Sin ella el registro
// de auditoría no puede firmarse, así que el servidor no arranca.

app.listen(config.PORT, () => {
  console.log(`Server is running on http://localhost:${config.PORT} (${config.NODE_ENV})`);
});
