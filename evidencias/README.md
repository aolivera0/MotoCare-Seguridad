# Evidencias de RNF-07 (sanitización) y RNF-10 (auditoría)

Cada prueba se ejecuta dos veces:

- **antes**, sobre el código original (tag `linea-base`);
- **después**, al terminar la implementación.

Comparar las dos salidas muestra el efecto de cada requisito.

| Carpeta | Contenido |
| --- | --- |
| `antes/jest-antes.txt` | Salida de `npm run test:seguridad` sobre `linea-base`: 29 de 30 pruebas fallan. Cada falla muestra lo que respondía el sistema |
| `antes/sqlmap/` | V-12: sqlmap 1.9.6 (nivel 1, riesgo 1) contra login, `GET /pedidos/:id` y `GET /productos/:id/resenas` |
| `despues/` | Las mismas pruebas al terminar la implementación |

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
