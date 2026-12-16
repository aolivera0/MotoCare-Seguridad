# 📝 Documentación del Trabajo - Módulo de Vendedor y Administrador

**Autor:** Kevin Andrés Dussán Ruiz  
**Rama de Git:** `feature/portales-vendedor-admin`  
**Proyecto:** MotoCare

Este documento describe detalladamente los cambios realizados en el frontend y backend para habilitar los portales del **Vendedor** y del **Administrador**, cumpliendo con la entrega asignada.

---

## 🛠️ Resumen de Implementación

Se completaron los portales solicitados permitiendo el registro de productos por parte de vendedores (con subida de imágenes y selección de motos compatibles) y la moderación/aprobación de estos productos por parte del Administrador.

Adicionalmente, se corrigió un bug estructural crítico en la validación del backend que impedía el correcto funcionamiento de las validaciones de Zod en todo el proyecto.

---

## 💻 Backend: Nuevos Endpoints y Ajustes

### 1. Endpoints de Productos (`productos.routes.ts`)

- **Obtener Categorías**: `GET /api/productos/categorias` (Público)
  - Retorna todas las categorías cargadas en la BD (Aceites, Frenos, Llantas, etc.), permitiendo que el vendedor las elija en un combo.
- **Obtener Pendientes**: `GET /api/productos/pendientes` (Privado - Solo `Admin`)
  - Lista los repuestos creados por los vendedores cuyo estado de moderación es `'Pendiente'`.
- **Aprobar Producto**: `PATCH /api/productos/:id/aprobar` (Privado - Solo `Admin`)
  - Cambia el campo `estado_moderacion` en la base de datos de `'Pendiente'` a `'Aprobado'`.

### 2. AWS S3 Fallback Inteligente (`s3.config.ts`)
- Se implementó un control en la función `uploadImageToS3`. Si en desarrollo local no se cuenta con las variables de entorno de AWS S3 (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` o `AWS_S3_BUCKET_NAME`), el backend no se caerá con un error 500. En su lugar, emitirá una advertencia y retornará una URL de imagen de motocicleta genérica (alojada en Unsplash) para que las pruebas locales sigan funcionando con normalidad.

### 3. Corrección de Bug Crítico (`validate.middleware.ts`)
- **Problema:** El middleware de validación `validate(schema)` original ejecutaba `schema.parse(req.body)` pero **nunca guardaba el resultado**. En Zod, la función `parse()` retorna el objeto con las coerciones y transformaciones aplicadas, pero no muta la entrada original. Como consecuencia, las variables coercionadas (como `precio` y `stock` que llegan como strings en multipart/form-data) y los campos transformados (como `motosCompatibles` que pasa de JSON string a Array) no eran alterados, causando errores de sintaxis en las consultas de base de datos (`invalid input syntax for type integer: "["`).
- **Solución:** Se actualizó el middleware para reasignar el cuerpo del request: `req.body = schema.parse(req.body);`. Esto soluciona la compatibilidad y limpia los datos para todos los módulos que usen validación Zod.

---

## 🎨 Frontend: Vistas y Componentes

### 1. Formulario de Publicación (`/vendedor/nuevo-producto`)
- **Ubicación:** `frontend/src/pages/Vendedor/NuevoProducto.tsx`
- **Características:**
  - Formulario moderno maquetado con TailwindCSS.
  - Carga dinámicamente las categorías del backend.
  - Permite subir un archivo de imagen y lo envía usando `FormData` al servidor.
  - Obtiene el catálogo de motocicletas del sistema (`/api/motos/catalogo`) y renderiza un listado de checkboxes ordenado para que el vendedor asocie las motos compatibles con el repuesto.
  - Deshabilita el botón de envío y muestra un estado de carga mientras se procesa la subida de la imagen.

### 2. Panel del Administrador (`/admin/dashboard`)
- **Ubicación:** `frontend/src/pages/Admin/Dashboard.tsx`
- **Características:**
  - Panel administrativo que lista en una tabla todos los repuestos con estado `'Pendiente'`.
  - Muestra la imagen preliminar del producto, nombre, categoría, stock, precio, y las compatibilidades con motocicletas.
  - Ofrece el botón de **Aprobar** que consume la API del backend de forma asíncrona, notificando al usuario mediante una alerta verde y removiendo la fila del producto de forma reactiva sin recargar la página.

### 3. Conexión de Login / Registro
- **Login (`Login.tsx`)**: Se conectó a la API real `POST /api/auth/login`. Tras una autenticación exitosa, guarda el token JWT y el objeto del usuario en el `localStorage`. Adicionalmente, implementa una redirección inteligente según el rol del usuario:
  - `Admin` -> `/admin/dashboard`
  - `Vendedor` -> `/vendedor/nuevo-producto`
  - `Comprador` -> `/catalogo`
- **Registro (`Registro.tsx`)**: Se conectó a `POST /api/auth/register`. El formulario se actualizó dividiendo el campo anterior de "Nombre Completo" en **Nombres** y **Apellidos** individuales para cumplir con las restricciones del backend.
- **Layout Principal (`MainLayout.tsx`)**: Se adaptó para que lea el usuario logueado en tiempo real, muestre su nombre y rol en el Navbar, y oculte/muestre los enlaces correspondientes de forma dinámica. El botón **Salir** limpia el `localStorage` y redirige al login.

---

## 🧪 Instrucciones para Pruebas Locales

Para probar la integración de extremo a extremo, sigue estos pasos:

1. **Iniciar Base de Datos:**
   ```bash
   docker compose up -d
   ```
2. **Inicializar y Poblar Datos (Seed):**
   *Ejecutar en la carpeta `backend`*
   ```bash
   npm run db:init
   npm run db:seed
   ```
   *(Nota: La contraseña para el administrador por defecto `admin@motocare.com` es `admin123`)*

3. **Ejecutar Backend:**
   *En la carpeta `backend`*

   El backend necesita sus secretos en `backend/.env`, incluida la clave del registro de auditoría (`AUDIT_HMAC_KEY`, RNF-10); sin ellos no arranca. Se generan una sola vez:
   ```bash
   npm run secrets:generate
   ```
   Si la base de datos ya existía, aplica también las migraciones de `backend/migrations/` con `npm run db:migrate` (o vuelve a correr `npm run db:init`).
   ```bash
   npm run dev
   ```

4. **Ejecutar Frontend:**
   *En la carpeta `frontend`*
   ```bash
   npm run dev
   ```

5. **Flujo de Prueba Recomendado:**
   - Ve a `http://localhost:5173/registro` y crea un usuario de tipo **Vendedor**.
   - Inicia sesión con el vendedor creado.
   - Ve al formulario de publicar repuesto (`/vendedor/nuevo-producto`), ingresa los datos, adjunta una foto, selecciona compatibilidades (ej. MT-09) y guarda el producto.
   - Cierra sesión e inicia sesión con la cuenta de administrador: `admin@motocare.com` / `admin123`.
   - Automáticamente entrarás a `/admin/dashboard`. Verás el producto creado en la tabla. Presiona **Aprobar**.
   - Cierra sesión e ingresa como **Comprador** (o ve a `/catalogo`). El repuesto que acabas de aprobar ahora aparecerá visible para todos los clientes de la plataforma.
