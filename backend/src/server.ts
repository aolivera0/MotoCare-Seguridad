import app from './app';
import { claveHmac } from './services/auditoria.service';

// RNF-10: sin una clave HMAC válida el registro de auditoría no puede firmarse,
// así que el servidor no arranca (falla de forma segura en lugar de operar sin auditoría).
try {
  claveHmac();
} catch (error: any) {
  console.error(error.message);
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
