# Evidencias de RNF-07 (sanitización) y RNF-10 (auditoría)

Cada prueba se ejecuta dos veces:

- **antes**, sobre el código original (tag `linea-base`);
- **después**, al terminar la implementación.

Comparar las dos salidas muestra el efecto de cada requisito.

| Carpeta | Contenido |
| --- | --- |
| `antes/jest-antes.txt` | Salida de `npm run test:seguridad` sobre `linea-base`: 29 de 30 pruebas fallan. Cada falla muestra lo que respondía el sistema |
| `antes/sqlmap/` | V-12: sqlmap 1.9.6 (nivel 1, riesgo 1) contra login, `GET /pedidos/:id` y `GET /productos/:id/resenas` |
| `despues/jest-rnf07.txt` | RNF-07 implementado: 23 de 23 pruebas pasan (17 de sanitización e integridad de precios, 6 de regresión) |
| `despues/sqlmap/` | V-12 sobre el código con RNF-07 |
| `despues/jest-despues.txt` | RNF-07 y RNF-10 implementados: 37 de 37 pruebas pasan |
| `despues/auditoria-muestra.txt` | Un registro de cada tipo de la tabla `"Auditoria"` tras correr las pruebas, y la comprobación de que no guarda contraseñas ni tokens |

## Lo que muestra la línea base

| ID | Qué pasaba antes |
| --- | --- |
| V-01 | Un pedido con `precio_unitario: 1` se cobraba en **$1** en lugar de $54.000 |
| V-02 | Un pedido sin precio se rechazaba: el servidor exigía que el cliente dijera cuánto cobrar |
| V-03 | Se podía comprar un producto sin aprobar (201) |
| V-04 a V-06 | `cantidad: "abc"`, `1.5`, ids `abc` y calificación `4.5` daban **500** y devolvían el mensaje interno de PostgreSQL (`invalid input syntax for type integer`) |
| V-07 | `Maria@MotoCare.com` creaba una segunda cuenta para `maria@motocare.com` |
| V-08 | Se aceptaban nombres de 10.000 caracteres o con `<img src=x onerror=alert(1)>` |
| V-09 | El nombre del usuario entraba sin escapar al HTML del correo: un enlace malicioso quedaba activo junto al enlace legítimo de recuperación |
| V-10 | Se aceptaba un archivo HTML que declaraba ser `image/png` |
| V-11 | Se aceptaban contraseñas de 80 caracteres y, por el límite de 72 bytes de bcrypt, **entraba otra contraseña que solo compartía los primeros 72** |
| V-12 | sqlmap no encontró inyección SQL en `correo`, `password`, el id de pedido ni el id de producto. Las consultas ya estaban parametrizadas, así que este control existía antes; tras RNF-07 la entrada se rechaza con 400 antes de llegar a la BD |
| A-01 a A-11 | No existía ningún registro de auditoría (`relation "Auditoria" does not exist`) ni forma de verificar su integridad |

## Lo que muestra el después (RNF-07)

| ID | Qué pasa ahora |
| --- | --- |
| V-01, V-02 | El total se calcula con el precio de la BD; un `precio_unitario` enviado por el cliente se descarta |
| V-03 | Comprar un producto sin aprobar responde 409 |
| V-04 a V-06 | Tipos e ids inválidos responden 400 con el campo y el motivo, sin mensajes internos de PostgreSQL |
| V-07 | El correo se normaliza a minúsculas y es único sin importar mayúsculas (índice sobre `lower(correo)`) |
| V-08 | Nombres de más de 60 caracteres o con símbolos HTML responden 400 |
| V-09 | El nombre llega escapado al correo (`&lt;a href=...`) |
| V-10 | La imagen se valida por sus primeros bytes (JPEG, PNG o WEBP); un HTML disfrazado responde 400 |
| V-11 | Contraseñas de más de 72 bytes responden 400 |
| V-12 | sqlmap sigue sin encontrar inyección, pero ya no provoca ningún error 500: antes hubo 76 en pedidos y 72 en reseñas; ahora todo se rechaza con 400 antes de llegar a la BD |
| R-01 a R-06 | Los flujos normales del frontend siguen funcionando |

## Lo que muestra el después (RNF-10)

| ID | Qué pasa ahora |
| --- | --- |
| A-01 | Cada login queda registrado con resultado, correo, IP y user-agent; los fallidos también |
| A-02, A-12 | Las acciones de administración, productos y contraseña guardan quién las hizo y sobre qué recurso |
| A-03, A-04 | Accesos denegados, tokens inválidos y entradas rechazadas quedan registrados; de una validación fallida se guardan los nombres de los campos, no sus valores |
| A-05 | El log no contiene contraseñas, tokens ni direcciones |
| A-06 | `GET /api/admin/auditoria/verificar` confirma que la cadena HMAC está íntegra |
| A-07 a A-09 | Cambiar un registro, borrarlo o recalcular su hash sin la clave se detecta, y se señala el primer registro afectado |
| A-10 | UPDATE, DELETE y TRUNCATE sobre la tabla se rechazan |
| A-11 | 50 logins simultáneos generan 50 registros sin romper la cadena |

## Cómo repetirlas

Pruebas automáticas (desde `backend/`, con `docker compose up -d db` corriendo):

```bash
npm run test:seguridad > ../evidencias/despues/jest-despues.txt 2>&1
```

sqlmap (V-12). Primero levanta el backend contra la base de datos de pruebas, en otra terminal:

```bash
npm run start:pruebas
```

Luego, desde `backend/`:

```bash
./tests/sqlmap.sh ../evidencias/despues/sqlmap
```

Úsalo solo contra tu propio servidor local.
