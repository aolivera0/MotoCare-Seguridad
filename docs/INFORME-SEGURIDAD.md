# MotoCare: implementación de RNF-01, RNF-08 y RNF-14

Informe técnico de la implementación de tres requisitos no funcionales de seguridad sobre el repositorio MotoCare-Seguridad (commit 3b6a371), siguiendo el documento "MotoCare — Requisitos no funcionales de seguridad y casos de prueba".

## 1. Resumen

Se implementaron tres requisitos:

| RNF | Requisito | Debilidades que cierra | Casos de prueba |
|---|---|---|---|
| RNF-01 | Gestión segura de secretos y configuración | H-02, H-10, H-11 | CP-01, CP-02 |
| RNF-08 | Recuperación de contraseña con tokens de un solo uso que expiran | H-01, H-06 | CP-15 a CP-18 |
| RNF-14 | Autenticación de doble factor (TOTP, RFC 6238) | H-05 (parcial), H-09 (parcial) | CP-29, CP-30 |

Resultado de la verificación: **41 de 41 pruebas automatizadas aprobadas** (`npm run test:security`) contra PostgreSQL real, más un recorrido completo en navegador (Chromium) del enrolamiento de 2FA del administrador, el login con código, el código erróneo, la página de seguridad y la recuperación de contraseña. Backend y frontend compilan sin errores (`tsc`, `vite build`).

No se agregaron dependencias criptográficas externas: todo usa el módulo nativo `crypto` de Node.js. La única dependencia nueva es `qrcode` (generar la imagen del QR en el servidor).

## 2. RNF-01 · Gestión segura de secretos y configuración

### 2.1 Problema encontrado

- `auth.service.ts` y `auth.middleware.ts` usaban `process.env.JWT_SECRET || 'fallback_secret'`. Sin `.env`, el servidor arrancaba y firmaba tokens con un secreto público: cualquiera podía fabricar un JWT de Administrador (H-02).
- `docker-compose.yml` tenía la contraseña `motocare_password` escrita y publicaba PostgreSQL en `0.0.0.0:5432` (H-10).
- `credenciales.txt` con todas las claves de prueba estaba versionado (H-11).
- `process.env` se leía en 9 archivos distintos, cada uno con su propio valor por defecto.

### 2.2 Diseño de la solución

Un único módulo, `backend/src/config/env.ts`, es el punto de lectura de todo el entorno. Valida con un esquema Zod al importarse y, si algo falla, imprime qué variable está mal (nunca su valor) y termina con `process.exit(1)` antes de que Express abra el puerto. El resto del código importa el objeto `config`, congelado con `Object.freeze`.

Reglas de validación de cada secreto:

1. Obligatorio.
2. Exactamente 64 caracteres hexadecimales (32 bytes = 256 bits).
3. No puede ser un valor por defecto conocido (`fallback_secret`, `motocare_password`, `TEST-1234567890`, etc.).
4. Los tres secretos deben ser distintos entre sí (separación de claves). Si `JWT_MFA_SECRET` fuera igual a `JWT_SECRET`, el token temporal de 2FA sería aceptado como sesión y el segundo factor quedaría anulado.
5. `DATABASE_URL` no puede contener la contraseña por defecto.

Secretos que maneja ahora el backend:

| Variable | Uso | Tamaño |
|---|---|---|
| `JWT_SECRET` | Firma HS256 de los JWT de sesión | 256 bits |
| `JWT_MFA_SECRET` | Firma del token temporal de 5 min entre contraseña y código TOTP | 256 bits |
| `DATA_ENCRYPTION_KEY` | Clave maestra para cifrar los secretos TOTP (AES-256-GCM) y derivar la clave HMAC de los códigos de respaldo | 256 bits |
| `POSTGRES_PASSWORD` (raíz) | Contraseña de PostgreSQL en Docker | 192 bits (base64url) |

`JWT_RESET_SECRET` desaparece: con RNF-08 la recuperación ya no usa JWT.

### 2.3 Generación de secretos

`backend/scripts/generate-secrets.ts` (`npm run secrets:generate`):

- Crea `.env` (raíz, para Docker) y `backend/.env` a partir de las plantillas `.env.example`.
- Rellena cada secreto con `crypto.randomBytes(32).toString('hex')`.
- Construye `DATABASE_URL` con la misma contraseña que usará Docker, apuntando a `127.0.0.1`.
- No sobrescribe valores existentes salvo con `--rotate`.
- Escribe los archivos con permisos `0600` y no imprime ningún valor.

### 2.4 Infraestructura y repositorio

- `docker-compose.yml`: la contraseña se lee con `${POSTGRES_PASSWORD:?mensaje}`, así que `docker compose up` falla si no está definida. El puerto se publica como `127.0.0.1:5432:5432` y se activa `scram-sha-256`.
- `.gitignore` (raíz, backend y frontend): ignoran `.env`, `.env.*` (salvo `.env.example`), `credenciales.txt`, `*.pem`, `*.key` y la bandeja de correo simulada.
- `credenciales.txt` se eliminó. Las cuentas de prueba siguen documentadas en `seed.sql`.
- `frontend/.env.example` advierte que todo lo que empieza por `VITE_` queda incrustado en el JavaScript público.

### 2.5 Archivos que dejaron de leer `process.env`

`server.ts` (importa `config` primero), `app.ts`, `utils/db.ts`, `config/s3.config.ts`, `config/mercadopago.ts`, `services/pedidos.service.ts` (ya no usa el token falso `TEST-1234567890`), `services/mail.service.ts`, `services/auth.service.ts`, `middlewares/auth.middleware.ts`, `scripts/run-init.ts` y `scripts/run-seed.ts`.

Cambios complementarios hechos en los mismos archivos: el middleware ya no imprime el JWT en consola cuando falla, `/api/health` ya no devuelve el texto del error de la BD, CORS se limita a `FRONTEND_URL`, se quita `X-Powered-By`, el cuerpo JSON se limita a 10 KB y `usuarios.service.ts` deja de hacer `SELECT *` (habría expuesto el hash de la contraseña y el secreto TOTP cifrado).

## 3. RNF-08 · Recuperación de contraseña con tokens de un solo uso

### 3.1 Problema encontrado

- `/forgot-password` devolvía `preview_url` con el enlace y el token: cualquiera podía robar una cuenta conociendo solo el correo (H-01, crítica).
- El token era un JWT de 15 minutos reutilizable: se podía usar muchas veces hasta que venciera (H-06).
- Cambiar la contraseña no cerraba las sesiones abiertas: un atacante con un JWT robado seguía dentro 24 horas.
- El enlace se imprimía en consola y en logs.

### 3.2 Diseño

Se reemplaza el JWT por un **token opaco aleatorio** guardado por hash:

1. Se generan 32 bytes con `crypto.randomBytes` y se codifican en base64url (43 caracteres, seguros en URL).
2. En la BD se guarda solo `SHA-256(token)` (64 hex). Como el token tiene 256 bits de entropía, no hace falta sal ni un hash lento: es imposible invertirlo por fuerza bruta. Un volcado de la tabla no sirve para restablecer contraseñas.
3. La expiración (`expira_en`) la calcula PostgreSQL (`CURRENT_TIMESTAMP + make_interval(mins => 15)`), no el reloj de Node.
4. El token solo viaja dentro del correo.

Tabla nueva `TokenRecuperacion`:

| Columna | Tipo | Nota |
|---|---|---|
| id_token | SERIAL | PK |
| id_usuario | INTEGER | FK a Usuario, ON DELETE CASCADE |
| token_hash | CHAR(64) | UNIQUE, CHECK `^[0-9a-f]{64}$` |
| expira_en | TIMESTAMPTZ | |
| usado_en | TIMESTAMPTZ | NULL mientras no se use ni se anule |
| created_at | TIMESTAMPTZ | |

Columna nueva `Usuario.token_version` (INTEGER, por defecto 0).

### 3.3 Flujo de solicitud (`POST /api/auth/forgot-password`)

1. El controlador responde **de inmediato** `200` con un mensaje fijo, exista o no el correo. El trabajo sigue en segundo plano, así ni el cuerpo, ni el código, ni el tiempo de respuesta revelan si el correo está registrado.
2. Si el usuario existe, en una transacción: se anulan sus tokens pendientes (solo vale el último enlace), se borran tokens vencidos hace más de un día y se inserta el nuevo hash.
3. Se envía el correo. El nombre del usuario se escapa antes de insertarlo en el HTML.
4. En desarrollo sin SendGrid, el correo se guarda como archivo en `backend/.mail-outbox/` (permisos 0600, ignorado por git) en lugar de imprimirse en consola. En producción sin SendGrid se registra un error y no se envía.

### 3.4 Flujo de restablecimiento (`POST /api/auth/reset-password`)

1. Zod exige que el token tenga exactamente el formato de 43 caracteres base64url; cualquier otra cosa se rechaza con 400 sin tocar la BD.
2. Se calcula bcrypt de la nueva contraseña **antes** de abrir la transacción, para no retener bloqueos.
3. Un único `UPDATE ... SET usado_en = now() WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > now() RETURNING id_usuario` consume el token de forma atómica. Si dos peticiones llegan a la vez con el mismo token, PostgreSQL bloquea la fila y solo una obtiene resultado.
4. Si no hay fila, se responde 400 con un mensaje único que no distingue entre token inexistente, usado o vencido.
5. Se actualiza `password_hash` y se incrementa `token_version`.
6. Se anulan los demás tokens pendientes del usuario.

### 3.5 Revocación de sesiones con `token_version`

Cada JWT incluye el claim `tv` con el `token_version` del usuario al emitirlo. El middleware `autenticar` ya consultaba la BD para revisar el estado de la cuenta; ahora también compara `tv` con `token_version`. Al restablecer la contraseña el valor sube en 1 y todos los JWT anteriores reciben 401, en todos los dispositivos, sin listas negras ni almacenamiento extra.

Además, el middleware fija `algorithms: ['HS256']` (rechaza `alg: none`) y toma el rol de la BD, no del token.

### 3.6 Cambios en el frontend

- `ResetPassword.tsx`: lee el token una vez y lo borra de la barra de direcciones con `history.replaceState`, para que no quede en historial, marcadores ni capturas. Al terminar, limpia la sesión local.
- `index.html`: `<meta name="referrer" content="no-referrer">`, para que la URL con token no se envíe a terceros en la cabecera Referer.
- `services/api.ts`: si el backend responde 401 con una sesión guardada (sesión revocada), limpia `localStorage` y redirige a `/login?sesion=expirada`, donde se muestra un aviso.

## 4. RNF-14 · Autenticación de doble factor (TOTP)

### 4.1 Algoritmo

Se implementó TOTP directamente en `backend/src/utils/totp.ts` para que el algoritmo quede visible y auditable:

- **HOTP (RFC 4226):** `HMAC-SHA1(K, C)` con el contador C de 8 bytes big-endian, truncamiento dinámico (los 4 bits bajos del último byte dan el desplazamiento), se toman 31 bits y se reduce módulo 10^6.
- **TOTP (RFC 6238):** C = ⌊tiempo Unix / 30⌋.
- Parámetros: SHA-1, 6 dígitos, 30 s, compatibles con Google Authenticator, Microsoft Authenticator y Authy.
- Secreto de 160 bits (`randomBytes(20)`, tamaño recomendado por la RFC 4226), codificado en Base32 (RFC 4648).
- Ventana de ±1 intervalo (±30 s) para tolerar el desfase del reloj del teléfono. Se recorren los tres pasos siempre, con `timingSafeEqual`, para que el tiempo de respuesta no revele cuál coincidió.
- La implementación se validó contra los **vectores oficiales del Apéndice B de la RFC 6238** con SHA-1, SHA-256 y SHA-512.

### 4.2 Almacenamiento del secreto: AES-256-GCM

El secreto TOTP no puede guardarse con hash porque el servidor necesita usarlo para calcular el código. Se cifra con AES-256-GCM (`utils/crypto.ts`):

- Formato `v1:iv:tag:cifrado` en Base64. El prefijo de versión permite rotar la clave o el algoritmo en el futuro.
- IV aleatorio de 96 bits en cada cifrado (reutilizar un IV con la misma clave rompe GCM). Etiqueta de 128 bits.
- **AAD** = `usuario:<id>:totp`. Liga el cifrado a su dueño: si alguien copia el secreto cifrado de un usuario a la fila de otro, el descifrado falla.
- Si la etiqueta no valida (dato alterado, clave cambiada), se registra el incidente en el servidor y el cliente recibe un error genérico, sin sesión.
- La clave de cifrado no es `DATA_ENCRYPTION_KEY` directamente: se deriva con **HKDF-SHA256** (`info = "motocare/v1/totp-secret-encryption"`). Con otro `info` se deriva la clave HMAC de los códigos de respaldo. Comprometer una subclave no revela la otra.

### 4.3 Códigos de respaldo

- 10 códigos por usuario, formato `XXXXX-XXXXX` con el alfabeto Base32 de Crockford (32 símbolos sin I, L, O, U; 50 bits de entropía por código, sin sesgo porque el alfabeto tiene exactamente 32 símbolos).
- Se guardan como `HMAC-SHA256(subclave, código)` en la tabla `CodigoRespaldo`. Con un SHA-256 simple, 50 bits se podrían atacar offline; con HMAC hace falta además la clave del servidor.
- Se muestran una sola vez. El usuario debe confirmar que los guardó para continuar.
- Cada código se consume con un `UPDATE ... WHERE usado_en IS NULL`: un segundo uso no encuentra fila.

### 4.4 Defensas adicionales

- **Anti-reutilización:** se guarda `totp_ultimo_paso`. Un código solo se acepta si su paso es mayor que el último aceptado (`UPDATE ... WHERE totp_ultimo_paso < $paso`). Un código interceptado no sirve aunque siga dentro de su ventana.
- **Anti-fuerza-bruta:** 5 códigos erróneos consecutivos bloquean la verificación durante 15 minutos (429), incluso con un código correcto. Sin esto, el millón de combinaciones se agotaría en minutos.
- **Tokens temporales separados:** tras la contraseña se emite un JWT de 5 minutos firmado con `JWT_MFA_SECRET` y con `typ` = `mfa_verificar` o `mfa_configurar`. Solo lo aceptan las rutas de 2FA. Contra `/api/admin` falla la firma, porque esas rutas verifican con `JWT_SECRET`.
- **Desactivar exige contraseña y un código válido**, y está prohibido para los roles obligados.
- El token temporal se guarda solo en memoria (estado de React), nunca en `localStorage`.

### 4.5 Columnas y tablas nuevas

`Usuario`: `totp_habilitado`, `totp_secreto_cifrado`, `totp_secreto_pendiente` (durante el enrolamiento, antes de confirmar), `totp_ultimo_paso`, `totp_intentos_fallidos`, `totp_bloqueado_hasta`.

`CodigoRespaldo`: `id_codigo`, `id_usuario` (FK, CASCADE), `codigo_hash` CHAR(64), `usado_en`, `created_at`, con UNIQUE (`id_usuario`, `codigo_hash`).

### 4.6 Flujo de inicio de sesión

`POST /api/auth/login` puede responder de tres formas:

| Situación | Respuesta |
|---|---|
| Usuario sin 2FA y rol no obligado | `{ usuario, token }`: sesión completa, como antes |
| Usuario con 2FA activo | `{ mfa_requerido: true, mfa_token }` |
| Rol obligado (Admin) sin 2FA | `{ mfa_configuracion_requerida: true, mfa_token }` |

Después:

- **Con 2FA:** `POST /api/auth/2fa/verificar` con `Authorization: Bearer <mfa_token>` y `{ codigo }` o `{ codigo_respaldo }` → `{ usuario, token }`.
- **Admin sin 2FA:** `POST /api/auth/2fa/configurar` (QR) y `POST /api/auth/2fa/activar` con `{ codigo }` → códigos de respaldo y sesión. El administrador no puede entrar sin enrolarse.

Los roles obligados se configuran con `MFA_REQUIRED_ROLES` (por defecto `Admin`).

### 4.7 Endpoints nuevos

| Método y ruta | Token aceptado | Uso |
|---|---|---|
| POST /api/auth/2fa/verificar | mfa_verificar | Segundo paso del login |
| POST /api/auth/2fa/configurar | sesión o mfa_configurar | Genera secreto y QR |
| POST /api/auth/2fa/activar | sesión o mfa_configurar | Confirma con un código y entrega códigos de respaldo |
| GET /api/auth/2fa/estado | sesión | Activo, obligatorio, códigos restantes |
| POST /api/auth/2fa/desactivar | sesión | Requiere contraseña y código; prohibido para Admin |
| POST /api/auth/2fa/codigos-respaldo | sesión | Regenera los 10 códigos |

Todos los cuerpos se validan con esquemas Zod estrictos (`strictObject`: campos desconocidos se rechazan).

### 4.8 Frontend

- `Login.tsx`: tres pasos (credenciales, código, configuración). Permite cambiar a código de respaldo y vuelve al inicio si el token de 5 minutos vence.
- `components/Seguridad/ConfigurarDosPasos.tsx`: asistente reutilizable con QR, clave manual y campo para el código.
- `components/Seguridad/CodigosRespaldo.tsx`: muestra los códigos, permite copiarlos o descargarlos y exige confirmar que se guardaron.
- `pages/Cuenta/Seguridad.tsx` (ruta `/cuenta/seguridad`, enlace "Seguridad" en el menú para todos los roles): activar, regenerar códigos y desactivar.
- `AuthLayout.tsx`: el panel derecho ahora se desplaza si el contenido es alto (el QR no cabía en los 600 px fijos).

El QR se genera en el backend como `data:image/png`. El secreto no se envía a ningún servicio externo de QR.

## 5. Guía paso a paso para ejecutar

### 5.1 Primera vez

```bash
# 1. Dependencias
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..

# 2. Secretos (crea .env y backend/.env)
cd backend && npm run secrets:generate && cd ..

# 3. Base de datos
sudo docker compose up -d
cd backend && npm run db:init && npm run db:seed && cd ..

# 4. Aplicación
npm run dev
```

`./start.sh` hace los pasos 2 a 4 automáticamente si faltan los `.env`.

### 5.2 Si ya tenías la base de datos creada

La contraseña de PostgreSQL cambió de `motocare_password` a una aleatoria. Un volumen ya inicializado conserva la contraseña anterior, así que hay dos opciones:

- **Recrear (borra los datos):** `sudo docker compose down -v`, luego `sudo docker compose up -d`, `npm run db:init` y `npm run db:seed`.
- **Conservar los datos:** entrar con `docker exec -it motocare_db psql -U motocare_user motocare_db`, ejecutar `ALTER USER motocare_user WITH PASSWORD '<valor de POSTGRES_PASSWORD en .env>';` y luego `cd backend && npm run db:migrate` para crear las columnas y tablas nuevas sin borrar nada.

### 5.3 Probar a mano

- **Admin:** entrar con `admin@motocare.com` / `admin123`. Se pide configurar 2FA: escanear el QR con Google Authenticator, escribir el código, guardar los códigos de respaldo. En el siguiente inicio de sesión se pide el código. Un mismo código no se acepta dos veces; si se acaba de activar, hay que esperar al siguiente código (30 s).
- **Comprador/Vendedor:** menú **Seguridad** → Activar verificación en dos pasos.
- **Recuperación:** "¿Olvidaste tu contraseña?". Sin SendGrid, abrir el `.html` más reciente de `backend/.mail-outbox/`. Usar el enlace una vez funciona; la segunda vez da error. Una sesión abierta en otra pestaña queda cerrada al cambiar la contraseña.
- **Prueba de vencimiento (CP-17):** poner `RESET_TOKEN_TTL_MINUTES=1` en `backend/.env`, reiniciar y esperar más de un minuto antes de usar el enlace.

### 5.4 Pruebas automatizadas

```bash
cd backend
npm run test:security
npm run db:seed   # restaura los datos de prueba
```

La suite cambia la contraseña de `maria@motocare.com` y activa 2FA en `admin@motocare.com`; por eso hay que volver a sembrar al terminar.

## 6. Resultados de las pruebas

Ejecución del 12 de diciembre de 2026 contra PostgreSQL 16 local: 41 aprobadas, 0 fallidas.

| ID | Procedimiento | Resultado esperado | Obtenido |
|---|---|---|---|
| CP-01 | Arrancar sin JWT_SECRET | Termina con error explícito y no abre el puerto | ✅ exit 1, puerto cerrado |
| CP-01c a f | Secreto por defecto, de menos de 256 bits, repetido entre usos, contraseña de BD por defecto | El proceso no arranca | ✅ los cuatro |
| CP-02 | JWT Admin firmado con 'fallback_secret' contra /api/admin/usuarios | 401 | ✅ 401 |
| CP-02b | Puerto de PostgreSQL | Solo 127.0.0.1 | ✅ (revisión de docker-compose; nmap desde otra máquina queda para el laboratorio con Docker) |
| CP-02c | Repositorio | .env y credenciales.txt fuera de git | ✅ |
| CP-02d | JWT con alg none | 401 | ✅ 401 |
| CP-15 | Recuperación con correo registrado y con uno inexistente | Respuestas idénticas, sin enlace ni token | ✅ 200 idéntico byte a byte |
| CP-16 | Usar el enlace dos veces | 200 y luego 400 | ✅ 200 / 400 |
| CP-16a | Pedir un enlace nuevo y usar el anterior | 400 | ✅ |
| CP-16b | 5 usos simultáneos del mismo token | Exactamente uno exitoso | ✅ 200,400,400,400,400 |
| CP-17 | Token vencido | 400 | ✅ 400 |
| CP-17b | JWT de la sesión anterior tras restablecer | 401 | ✅ 401 |
| CP-18 | Contenido de TokenRecuperacion | Solo hashes SHA-256 de 64 hex | ✅ |
| CP-06 (parcial) | Buscar eyJ y token= en la salida del servidor durante las pruebas | 0 coincidencias | ✅ 0 |
| TOTP-1 | Vectores de la RFC 6238 (SHA1/256/512) | Coinciden | ✅ 12 de 12 |
| CP-29a | Admin sin 2FA inicia sesión | No recibe sesión; debe configurar | ✅ |
| CP-29 | Admin con 2FA: sin código, código erróneo, código válido | Solo el válido emite sesión | ✅ 400 / 401 / 200 |
| CP-30 | Reutilizar un código TOTP aceptado | Rechazado | ✅ 401 |
| CP-30a/b | Token temporal contra /api/admin | Rechazado | ✅ 401 |
| CP-30c | Usar dos veces un código de respaldo | Segundo uso rechazado | ✅ 200 / 401 |
| RNF14-b | Secreto TOTP en BD | Cifrado `v1:iv:tag:cifrado` | ✅ |
| RNF14-d | Códigos de respaldo en BD | Solo HMAC-SHA256 | ✅ |
| RNF14-e | Admin intenta desactivar 2FA | 403 | ✅ |
| RNF14-f | 6 códigos erróneos seguidos | Bloqueo 429 a partir del sexto, incluso con código válido | ✅ 401×5, 429 |
| CP-28 | Alterar un byte del secreto cifrado | GCM lo detecta, error controlado, sin sesión | ✅ |
| CP-28b/c | Cifrar dos veces; descifrar con el id de otro usuario | Cifrados distintos; falla el AAD | ✅ |
| RNF14-g | Comprador activa y desactiva 2FA | Opcional, con contraseña y código | ✅ |

**Diferencia frente al documento de RNF:** en CP-29, el intento "sin código" responde 400 (error de validación de Zod), no 401. En ambos casos no se emite sesión, que es lo que verifica el caso.

## 7. Inventario de cambios

**Archivos nuevos**

- `backend/src/config/env.ts`: carga y validación del entorno (RNF-01)
- `backend/src/utils/crypto.ts`: tokens aleatorios, SHA-256, AES-256-GCM, HKDF, HMAC de códigos (RNF-08, RNF-14)
- `backend/src/utils/totp.ts`: HOTP/TOTP y Base32 (RNF-14)
- `backend/src/utils/http-error.ts`: errores con código HTTP
- `backend/src/services/mfa.service.ts`: lógica de 2FA (RNF-14)
- `backend/migrations/001_seguridad_rnf08_rnf14.sql`: migración idempotente
- `backend/scripts/generate-secrets.ts`: generador de secretos (RNF-01)
- `backend/scripts/security-tests.ts`: 41 pruebas automatizadas
- `.env.example`, `backend/.env.example`, `frontend/.env.example`
- `frontend/src/components/Seguridad/ConfigurarDosPasos.tsx`, `CodigosRespaldo.tsx`
- `frontend/src/pages/Cuenta/Seguridad.tsx`
- `docs/INFORME-SEGURIDAD.md`: este informe

**Archivos modificados**

- Backend: `server.ts`, `app.ts`, `utils/db.ts`, `config/s3.config.ts`, `config/mercadopago.ts`, `middlewares/auth.middleware.ts`, `services/auth.service.ts`, `services/mail.service.ts`, `services/pedidos.service.ts`, `services/usuarios.service.ts`, `controllers/auth.controller.ts`, `routes/auth.routes.ts`, `routes/health.routes.ts`, `schemas/auth.schema.ts`, `scripts/run-init.ts`, `scripts/run-seed.ts`, `init.sql`, `package.json` (scripts `secrets:generate`, `db:migrate`, `test:security`; dependencia `qrcode`)
- Frontend: `index.html`, `App.tsx`, `services/api.ts`, `services/auth.service.ts`, `pages/Auth/Login.tsx`, `pages/Auth/ResetPassword.tsx`, `components/Layout/MainLayout.tsx`, `components/Layout/AuthLayout.tsx`
- Raíz: `docker-compose.yml`, `.gitignore` (×3), `package.json`, `start.sh`, `README.md`

**Archivos eliminados:** `credenciales.txt`.

## 8. Limitaciones y trabajo pendiente

- **Historial de git.** Borrar `credenciales.txt` no lo quita de commits anteriores del repositorio original. Si ese historial es accesible, hay que considerar comprometidas esas contraseñas (son de prueba) y, si se quiere limpiar, usar `git filter-repo`.
- **Sesiones en localStorage.** El JWT de 24 h sigue en `localStorage` (H-09). Lo resuelve RNF-15 (refresh token en cookie HttpOnly), fuera de este alcance. El 2FA reduce el impacto de una contraseña robada, no el de un JWT robado por XSS.
- **Política de contraseñas.** Sigue el mínimo de 6 caracteres y bcrypt con costo 10 (RNF-05, no incluido).
- **Limitación de peticiones.** Login y recuperación no tienen rate limiting por IP (RNF-04). El bloqueo de 15 minutos cubre la fuerza bruta del código TOTP, no la de la contraseña.
- **Rotación de DATA_ENCRYPTION_KEY.** Si se rota, los secretos TOTP guardados no se pueden descifrar y los usuarios deben volver a enrolarse. El prefijo `v1:` deja preparada una rotación gradual futura.
- **Pérdida del teléfono y de los códigos.** No hay flujo de autoservicio. Un administrador de base de datos tendría que poner `totp_habilitado = false` y borrar las columnas `totp_*` del usuario tras verificar su identidad por otro medio.
- **Tiempo del servidor.** TOTP depende de que el reloj del servidor esté sincronizado (NTP). La ventana de ±30 s tolera desfases pequeños.
