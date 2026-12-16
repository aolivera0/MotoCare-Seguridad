# Pruebas de seguridad

Hay dos baterías:

- **Jest** (`npm run test:seguridad`, esta carpeta): validación de entradas (RNF-07), auditoría (RNF-10), rate limiting, bloqueo de cuenta, CAPTCHA, cabeceras, CORS, política de contraseñas y autorización sobre productos.
- **`npm run test:security`** (`scripts/security-tests.ts`, de la rama de Camilo): gestión de secretos, recuperación de contraseña y 2FA. Usa la base de datos de desarrollo y algunas pruebas la modifican (cambian contraseñas, activan 2FA), así que antes de cada corrida hay que reiniciarla: `npm run db:init && npm run db:seed && npm run test:security`.

Las pruebas de RNF-07 y RNF-10 se escribieron **antes** de implementar los requisitos. Describen el comportamiento esperado, así que:

- sobre el código original (tag `linea-base`) fallan, y la salida de Jest muestra lo que el sistema hace hoy;
- al terminar la implementación deben pasar todas.

Las dos salidas, guardadas en `evidencias/antes/` y `evidencias/despues/`, son la evidencia del cambio.

## Cómo correrlas

Requisitos: Docker y Node 22 o superior. Node 22 hace falta para levantar el backend con `npm run start:pruebas`, porque `uuid` 14 solo se publica como ESM.

```bash
cd backend && npm ci
npm run secrets:generate         # crea backend/.env con secretos y contraseña de BD propios
docker compose up -d db          # desde la raíz del repo
npm run test:seguridad
```

Cada ejecución reinicia la base de datos `motocare_test` (en el mismo servidor que `DATABASE_URL` de `backend/.env`) con `init.sql`, las migraciones y `seed.sql`. No toca la base de datos de desarrollo. Para usar otra base de datos, define `TEST_DATABASE_URL` (también la usa `npm run start:pruebas`). Por ejemplo, si el puerto 5432 está ocupado por otro proyecto:

```bash
docker run -d --name motocare_pruebas_db -p 127.0.0.1:5433:5432 \
  -e POSTGRES_USER=motocare_user -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" postgres:15-alpine
export TEST_DATABASE_URL=postgresql://motocare_user:<la contraseña de arriba>@localhost:5433/motocare_test
```

La contraseña `motocare_password` del proyecto original ya no sirve: `config/env.ts` se niega a arrancar con ella.

### Repetir el "antes" en cualquier momento

```bash
git worktree add ../linea-base linea-base
cd ../linea-base/backend && npm ci && npm run test:seguridad
```

## Pruebas

| ID | RNF | Qué verifica |
| --- | --- | --- |
| V-01 a V-03 | RNF-07 | El precio sale de la BD, no del cliente; no se compran productos sin aprobar |
| V-04 a V-08 | RNF-07 | Tipos, identificadores, longitudes, nombres y correos normalizados |
| V-09 | RNF-07 | Los datos del usuario se escapan en el HTML de los correos |
| V-10 | RNF-07 | Las imágenes se validan por su contenido, no por el tipo que declara el cliente |
| V-11 | RNF-07 | Contraseñas de más de 72 bytes (límite de bcrypt) |
| R-01 a R-06 | RNF-07 | Regresión: registro con tildes y ñ, producto con imagen, garaje, reseñas, administración y compra con el payload del frontend original siguen funcionando. Pasan antes y después |
| A-01 a A-05 | RNF-10 | Qué eventos se registran y que no se guarden secretos |
| A-12 | RNF-10 | Cambio de contraseña e imagen de producto. Se agregó después de la línea base; antes también fallaba, porque la tabla no existía |
| A-06 a A-11 | RNF-10 | Integridad de la cadena HMAC, detección de cambios y borrados, solo inserción, concurrencia |
| L-01 a L-03 | Rate limiting | 429 al sexto login y al superar el límite global; cambiar `X-Forwarded-For` no reinicia el contador |
| B-01 a B-04 | Bloqueo de cuenta | Bloqueo tras 5 fallos, también con intentos simultáneos; misma respuesta para cuenta bloqueada, contraseña errónea y correo inexistente; un login correcto reinicia el contador |
| C-01 a C-05 | CAPTCHA | Login, registro y recuperación de contraseña exigen un token de Turnstile válido (Cloudflare se simula) |
| H-01 a H-05 | Cabeceras y errores | Helmet, CORS por lista blanca, límite de 10 KB, errores internos sin detalles y sin trazas en el log por errores esperados |
| P-01 a P-05 | Contraseñas | Política de composición, límite en bytes, contraseñas comunes con adornos y la misma política al restablecer |
| Z-01 a Z-04 | Autorización | Un vendedor solo elimina sus productos; el administrador, cualquiera |

V-12 (sqlmap) es una prueba manual: ver `evidencias/README.md`.

## Contrato de la auditoría (RNF-10)

La implementación debe cumplir lo siguiente para que las pruebas A-xx pasen.

**Tabla `"Auditoria"`.** Los campos que entran en el HMAC se guardan como texto, tal como se firmaron. Con `JSONB` o `INET`, PostgreSQL reordenaría o normalizaría los valores y la verificación fallaría sin que nadie hubiera tocado nada.

| Columna | Tipo | Contenido |
| --- | --- | --- |
| `id` | `INTEGER` PK | Número de secuencia |
| `fecha` | `TEXT` | ISO 8601 (`new Date().toISOString()`) |
| `id_usuario` | `INTEGER` NULL | Quién hizo la acción, si se conoce |
| `correo` | `TEXT` NULL | Correo usado en un login (también si falla) |
| `accion` | `TEXT` | Ver lista de acciones |
| `recurso` | `TEXT` NULL | Método y ruta, por ejemplo `PATCH /api/productos/7/aprobar` |
| `id_recurso` | `TEXT` NULL | Id del objeto afectado |
| `resultado` | `TEXT` | `EXITO`, `FALLO` o `DENEGADO` |
| `ip` | `TEXT` | `req.ip` |
| `user_agent` | `TEXT` | Cabecera `User-Agent` |
| `detalle` | `TEXT` NULL | JSON serializado. Nunca contraseñas, tokens ni direcciones |
| `hmac_prev` | `CHAR(64)` | HMAC del registro anterior (`'0' × 64` en el primero) |
| `hmac` | `CHAR(64)` | HMAC de este registro |

**Acciones:** `LOGIN`, `REGISTRO`, `SOLICITUD_RECUPERACION`, `CAMBIO_PASSWORD`, `TOKEN_INVALIDO`, `ACCESO_DENEGADO`, `VALIDACION_FALLIDA`, `CAMBIO_ESTADO_USUARIO`, `PRODUCTO_CREADO`, `PRODUCTO_APROBADO`, `PRODUCTO_ELIMINADO`, `PRODUCTO_IMAGEN`, `PEDIDO_CREADO`, `PAGO_CONFIRMADO`, `CUENTA_BLOQUEADA`, `MFA_VERIFICACION`, `MFA_ACTIVADO`, `MFA_DESACTIVADO`, `MFA_CODIGOS_REGENERADOS`.

**HMAC.** Con la clave `K = Buffer.from(process.env.AUDIT_HMAC_KEY, 'hex')` (32 bytes):

```
hmac = HMAC-SHA256(K, hmac_prev + JSON.stringify([id, fecha, id_usuario, correo, accion, recurso,
                                                  id_recurso, resultado, ip, user_agent, detalle]))
```

El resultado va en hexadecimal. La inserción se serializa con `pg_advisory_xact_lock` dentro de una transacción, para que dos peticiones simultáneas no tomen el mismo `hmac_prev` (A-11).

**Solo inserción.** Hay triggers `BEFORE UPDATE OR DELETE` y `BEFORE TRUNCATE` que lanzan una excepción cuyo mensaje contiene "solo inserción" (A-10).

**Verificación.** `GET /api/admin/auditoria/verificar` (solo para Admin) responde:

```json
{ "status": "success", "data": { "integra": true, "total": 120, "primerRegistroInvalido": null } }
```

Recorre la tabla por `id`. Para cada fila recalcula el HMAC usando el `hmac` de la fila anterior que realmente existe, y comprueba también que `hmac_prev` coincida con él. `primerRegistroInvalido` es el `id` de la primera fila que no cuadra:

- un registro modificado falla en sí mismo (A-07, A-09);
- un registro borrado se nota en el siguiente (A-08).

## Limitaciones conocidas

- `PAGO_CONFIRMADO` no tiene prueba automática: exige simular la API de MercadoPago.
- En estas pruebas el usuario de la BD es superusuario y puede desactivar los triggers (así lo hacen A-07 a A-09). En producción la aplicación debería conectarse con un rol que solo tenga `INSERT` y `SELECT` sobre `"Auditoria"`; aun así, la cadena HMAC delata cualquier cambio hecho por quien no tenga `AUDIT_HMAC_KEY`.
- Si alguien borra los últimos registros, la cadena no lo detecta. Para cubrir ese caso habría que guardar fuera de la base de datos un ancla: el último `hmac` y el número de registros.
- Si otros RNF añaden CAPTCHA (RNF-09), límite de intentos (RNF-04) o doble factor (RNF-14) al login, el helper `login()` de estas pruebas tendrá que usar las claves de prueba del CAPTCHA y desactivar el límite cuando `NODE_ENV=test`.
