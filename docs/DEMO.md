# Demostración en vivo de los controles de seguridad

Duración aproximada: **8 a 10 minutos**. Parte en la aplicación (lo que ve un usuario) y parte con el guion de ataques, con el Monitor de seguridad a la vista para que cada ataque aparezca en el momento en que ocurre.

## Preparación (antes de presentar)

1. Base de datos limpia, desde `backend/`:

   ```bash
   npm run db:init && npm run db:seed
   ```

2. Llaves de prueba de Cloudflare, para que el CAPTCHA se vea sin depender de un dominio real:
   - `backend/.env`: `TURNSTILE_SECRET=1x0000000000000000000000000000000AA`
   - `frontend/.env`: `VITE_API_URL=http://localhost:4100/api` (el `PORT` de `backend/.env`) y `VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA`

3. Levantar el backend (`npx ts-node src/server.ts` en `backend/`) y el frontend (`npm run dev` en `frontend/`). Si ya estaban corriendo, **reiniciar el backend**: lee la configuración solo al arrancar.

4. Iniciar sesión como `admin@motocare.com` (contraseña del seed: `admin123`). Con `MFA_REQUIRED_ROLES=Admin`, la primera vez pide configurar el 2FA: hacerlo antes con una app autenticadora en el celular. Así también queda listo para mostrarlo.

5. Abrir **Monitor** en el menú del administrador (`/admin/seguridad`).

6. Pantalla dividida: el navegador con el Monitor a un lado y una terminal en `backend/` al otro, con letra grande. Probar una vez `npm run demo:ataques -- --auto` para comprobar que todo responde.

> El guion manda cada ataque desde una IP de loopback distinta (`127.0.X.Y`). En Linux funciona sin configurar nada y el rate limiting del "atacante" no afecta al navegador de quien presenta. En macOS o Windows todos los ataques salen de `127.0.0.1`: en ese caso, mostrar la parte de la aplicación **antes** del guion.

## Parte 1 · En la aplicación (3 min)

| Qué mostrar | Qué decir |
| --- | --- |
| *Crear cuenta*: escribir una contraseña y ver la lista de requisitos. Probar `Password123!` | Política de contraseñas: longitud, mayúsculas, números y símbolos, y además se rechazan las comunes aunque lleven adornos. El límite es en bytes porque bcrypt solo usa los primeros 72. |
| El widget de Cloudflare en el login, el registro y la recuperación | CAPTCHA: sin un token válido de Cloudflare el servidor rechaza la petición antes de tocar la base de datos. |
| Iniciar sesión como administrador con el código del celular | Verificación en dos pasos (TOTP), obligatoria para el rol Admin. |
| *¿Olvidaste tu contraseña?* y abrir el correo en `backend/.mail-outbox/` | El enlace es de un solo uso, caduca y la respuesta es la misma exista o no el correo. |

## Parte 2 · Ataques con el monitor a la vista (5 min)

En el Monitor, pulsar **Reiniciar contadores**. En la terminal:

```bash
npm run demo:ataques
```

Cada Enter ejecuta un paso. Mientras la terminal muestra la respuesta, el evento aparece resaltado en el monitor.

| Paso | Ataque | Qué se ve en el monitor | Control que lo detiene |
| --- | --- | --- | --- |
| 1 | Bot que inicia sesión sin CAPTCHA | "CAPTCHA rechazados" sube a 1 | Cloudflare Turnstile |
| 2 | Diccionario de 5 contraseñas contra una cuenta | 5 logins fallidos y "Cuenta bloqueada" (Defensa activada) | Bloqueo de cuenta |
|   | Sexto intento desde la misma IP | "Límite de peticiones superado" | Rate limiting por IP |
|   | Contraseña **correcta** desde otra IP | Login fallido por "cuenta bloqueada" | El bloqueo es por cuenta: cambiar de IP no sirve |
| 3 | Cabecera `X-Forwarded-For` falsa | Nada nuevo: sigue en 429 | El servidor no confía en esa cabecera sin proxy propio |
| 4 | Correo inexistente, contraseña errónea y cuenta bloqueada | Tres logins fallidos con motivos distintos | Al atacante le llega la misma respuesta y en un tiempo parecido; el motivo real solo queda en la auditoría |
| 5 | Inyección SQL y `<script>` en un formulario | "Entradas rechazadas" sube a 3 | Validación estricta y consultas parametrizadas |
| 6 | Vendedor borra el producto de otro, entra a rutas de admin y edita su JWT | "Accesos denegados" sube a 3 | Autorización por dueño y por rol; firma del JWT |
| 7 | Petición desde un sitio malicioso | Solo en la terminal: 403 y cabeceras de seguridad | CORS por lista blanca y Helmet |
| 8 | Borrar y alterar un registro de la auditoría en la base de datos | El recuadro de integridad se pone **rojo** e indica el registro alterado | Tabla de solo inserción y cadena HMAC-SHA256 |

Al terminar, el guion restaura el registro alterado y el recuadro vuelve a verde.

## Si algo falla

| Problema | Solución |
| --- | --- |
| La demo se cortó en el paso 8 y el monitor sigue en rojo | `npm run demo:ataques -- --restaurar` |
| El navegador recibe 429 al iniciar sesión | Se agotó el límite de 5 intentos de tu IP. Reiniciar el backend borra los contadores |
| El login dice "Verificación anti-bot fallida" | El token de Turnstile ya se usó o el widget no terminó: esperar a que diga "¡Operación exitosa!" |
| No aparece el CAPTCHA | Falta `VITE_TURNSTILE_SITE_KEY` en `frontend/.env` |
| El monitor dice "No se pudo consultar la auditoría" | La sesión de administrador venció: volver a iniciar sesión |
| Ensayar varias veces seguidas | Se puede: el guion usa IPs nuevas y reinicia sus cuentas de demostración en cada ejecución |
