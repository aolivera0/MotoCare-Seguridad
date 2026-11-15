# 🗺️ Roadmap de Desarrollo - MotoCare
**Proyecto:** Plataforma de Repuestos y Mantenimiento de Motocicletas
**Asignatura:** Ingeniería de Software II

---

## 🎯 Estado Actual del Proyecto
Este documento sirve como bitácora de los avances realizados en la implementación del sistema basado en los diseños de la **Entrega #2**.

### ✅ Fase 1: Infraestructura y Base de Datos (Refactorizado)
* **Contenedor Base de Datos:** Configuración de `docker-compose.yml` en la raíz para levantar PostgreSQL localmente.
* **Driver Nativo (pg):** 
  * Se eliminó el ORM Prisma para usar el driver nativo `pg` (PostgreSQL).
  * Se extrajo el esquema de la base de datos a un archivo SQL puro (`backend/init.sql`).
  * Se reescribieron todos los servicios (`auth`, `productos`, `pedidos`, `usuarios`) para usar consultas SQL crudas en lugar de los métodos de Prisma.
  * Se configuró el Pool de conexiones en `src/utils/db.ts`.

### ✅ Fase 2: Esqueleto del Backend (Completado)
* **Servidor Express (`app.ts`):** 
  * Middlewares globales configurados (CORS, Express JSON).
  * Manejo global de errores implementado.
  * Endpoint `GET /api/health` funcional y conectado a Prisma para validar estado de la BD.
* **Estructura de Directorios:** 
  * Creación de `controllers`, `services`, `routes`, `middlewares` y `config`.
* **Archivos Base (Placeholders):** 
  * Se dejaron creados los esqueletos (con TODOs) para que el equipo inicie el desarrollo de la lógica de negocio de: `Usuarios`, `Productos` y `Pedidos`.

### ✅ Fase 3: Integraciones Externas (Infraestructura S3)
* **Amazon S3:**
  * Dependencias instaladas (`@aws-sdk/client-s3`, `multer`).
  * Archivo de configuración creado (`src/config/s3.config.ts`) con la función `uploadImageToS3`.
  * Middleware de subida en RAM configurado (`src/middlewares/upload.middleware.ts`).
  * Variables de entorno preparadas en `backend/.env`.

### ✅ Fase 4: Módulo de Autenticación y Seguridad (Backend & Frontend) (Completado por Angel)
* **Dependencias:** Se instalaron `bcrypt` (encriptación), `jsonwebtoken` (sesiones) y `zod` (validación de datos).
* **Validación Robusta:** Se implementó `src/middlewares/validate.middleware.ts` junto con esquemas de Zod para interceptar correos.
* **Controladores y Servicios:**
  * Endpoint `POST /api/auth/register` y `POST /api/auth/login`.
* **Frontend:**
  * Conexión exitosa de `Login.tsx` y `Registro.tsx` consumiendo la API y almacenando el JWT.
  * Implementación del servicio real de correos mediante **SendGrid** (`mail.service.ts`).
  * Flujo funcional de recuperación y restablecimiento de contraseña (`ForgotPassword.tsx` y `ResetPassword.tsx`).

### ✅ Fase 5: Módulo de Catálogo y Productos (Backend & Frontend) (Completado por Maicol y Kevin)
* **Backend:**
  * `crearProducto` (Kevin): Endpoint protegido (`POST /api/productos`) para vendedores y administradores, con subida a AWS S3.
  * `aprobarProducto` (Kevin): Funcionalidad para que los Administradores aprueben publicaciones pendientes.
* **Frontend:**
  * `Home.tsx` (Maicol): Catálogo maquetado y funcional consumiendo los productos "Aprobados".
  * **Filtro de Compatibilidad (Maicol):** Desplegable que permite filtrar los productos según la motocicleta seleccionada.
  * **Carrito de Compras (Maicol):** Estado global utilizando `Zustand` para manejar el subtotal y la lista de productos seleccionados.
  * `NuevoProducto.tsx` (Kevin): Portal del vendedor para publicar, usando FormData para imágenes.
  * `Dashboard.tsx` (Kevin): Portal de Administrador para gestionar el inventario pendiente.

### ✅ Fase 6: Módulo de Pagos y Checkout (Completado por Jepherson)
* **Backend Transaccional:**
  * Lógica segura en `pedidos.service.ts` para descontar inventario y congelar precios, implementando transacciones SQL.
  * Integración con **MercadoPago** para la creación de la *Preference* de pago.
* **Frontend Checkout:**
  * Creación de `Checkout.tsx` solicitando dirección del comprador y finalizando con redirección al botón de MercadoPago.

### ✅ Fase 7: Módulo "Mantenimiento PRO" (Completado por Heider)
* **Script Seed:** Creación y ejecución de `seed.sql` para poblar el catálogo de motos maestras y cuenta Admin.
* **Worker Background (`worker.service.ts`):** 
  * Instalación de `node-cron`. Ejecución de lectura de kilometrajes a diario.
  * Lógica matemática integrada con el servicio de SendGrid (de Angel) para disparar correos de alerta de mantenimiento.
* **Backend API (`motos.routes.ts`):** Creación de endpoints protegidos (Garaje del usuario).
* **Frontend UI (`Garaje.tsx`):**
  * Maquetación completa de la vista "Mi Garaje". Registro y visualización de motocicletas de los compradores.

### ✅ Fase 8: Refactorización Estética y Estabilización (Release 1.0)
* **Diseño UI "Clean & Tech" (Estilo Oficial BMW):**
  * Se implementó una nueva paleta de colores de lujo (`#F4F7F6`, `#FFFFFF`, `#4F4F4F`, y acentos interactivos en Azul `#0066B1`).
  * Integración de microinteracciones, transiciones y animaciones fluidas (staggered reveals, hover effects, scale-up modals) a lo largo de toda la plataforma.
* **Estabilización de Componentes (Frontend):**
  * **Carrito (Zustand):** Se conectó correctamente la limpieza del carrito (`clearCart`) al cerrar sesión, y se redirigió la acción de "Proceder al Pago" hacia el `Checkout.tsx`. Solo visible para Compradores.
  * **Checkout:** Refactorizado con formulario extendido (País, Ciudad, Dirección, Teléfono, CP) y manejo correcto de estados vacíos sin crashear el enrutador.
  * **Catálogo:** Se resolvieron los fallos de renderizado de tarjeta y solapamiento del `z-index` de etiquetas vs. fotos.
  * **Garaje:** Se integró un Modal interactivo y animado para mostrar el historial de la Moto (simulación de línea de tiempo con eventos pasados y futuros).
* **Modo Simulador de APIs:**
  * Para evitar comprometer credenciales reales, se adaptó el backend para retornar los *tokens* (ej. recuperación de contraseña) directamente al frontend y visualizar el estado del Mantenimiento PRO en consola de forma nativa sin depender de *SendGrid* o *Resend*.

### ✅ Fase 9: Módulos Comerciales y Paneles (Release 2.0 - Final)
* **Panel de Administrador (Gestión y Métricas):**
  * Creación del Dashboard Estadístico de facturación y cantidad de usuarios activos en la plataforma.
  * Módulo de gestión y baneo de usuarios (`Suspender` o `Activar` cuentas fraudulentas).
  * Inyección del nombre del Vendedor en las tablas de Aprobación de Inventario.
* **Panel del Vendedor (Gestión de Inventario y Envíos):**
  * Vista de `Mis Productos` para gestionar el stock personal, consultar estados de aprobación y **Actualizar Fotos hacia AWS S3** en tiempo real.
  * Vista de `Mis Ventas` permitiendo visualizar detalles de facturación y direcciones de envíos reales hechas por los clientes mediante MercadoPago.
* **Panel del Comprador (Historial y Confianza):**
  * Historial de `Mis Compras` con estado de pedidos, productos adquiridos e información del vendedor respectivo.
  * Creación e integración del sistema de **Reseñas y Calificaciones (1 a 5 Estrellas)** conectando el Catálogo Público con la pasarela de compra (solo permite calificar artículos previamente pagados).
* **Internacionalización y Calidad:** 
  * Integración de `Intl.NumberFormat` y la librería `date-fns` a lo largo de toda la plataforma para forzar el formato local estricto (`es-CO`) en valores monetarios (`COP`) y visualización de fechas.
  * Limpieza del inventario semilla para arrancar la base de datos limpia de cara a la producción.

---


### ✅ Fase 10: Limpieza Arquitectónica y Preparación para Despliegue (Pre-Release)
* **Resolución de Bugs Críticos:**
  * Corrección de un fallo de renderizado en `Home.tsx` que afectaba a usuarios no autenticados (pantalla blanca por acceso a datos nulos).
  * Solución a errores de tipado de TypeScript en interfaces y limpieza general de importaciones no utilizadas.
* **Refactorización de Capa de Red (Network Layer):**
  * Centralización de todas las peticiones HTTP del frontend utilizando una instancia configurada de `Axios` (`services/api.ts`).
  * Eliminación completa de peticiones `fetch()` esparcidas por las vistas y automatización de la inyección del Token JWT mediante interceptores.
* **Clean Architecture en Frontend:**
  * **Tipos y Modelos:** Extracción y centralización de todas las interfaces (`Producto`, `Usuario`, `Venta`, etc.) en el directorio `frontend/src/types/index.ts`.
  * **Componentes UI:** Desacoplamiento de la tarjeta del catálogo (`ProductoCard.tsx`), reduciendo drásticamente la densidad del código en vistas principales como `Home.tsx` (pasando de ~240 líneas a ~120 líneas).
* **Verificación de Estabilidad Final:**
  * Compilación exitosa en `0 errores` tanto para el entorno Backend (`tsc`) como Frontend (`vite build`), garantizando que la aplicación esté en condiciones óptimas para el pase a producción.

## ⏳ Tareas Pendientes (Despliegue a Producción)
Aunque el código fuente del proyecto está 100% finalizado y localmente estable, falta desplegar la aplicación a la web para que los profesores puedan acceder desde cualquier navegador:

1. **Base de Datos (PostgreSQL en la nube):**
   * Crear instancia gratuita en **Neon.tech** o **Supabase**.
   * Ejecutar los scripts `init.sql` y `seed.sql` en la nube para migrar las tablas y los datos.
   * Cambiar la variable `DATABASE_URL` en el `.env` del backend.
2. **Backend (Render / Railway):**
   * Subir la carpeta `backend` a Render conectando el repositorio de GitHub.
   * Configurar los comandos de compilación y las variables de entorno.
3. **Frontend (Vercel / Netlify):**
   * Desplegar la carpeta `frontend` en Vercel.
   * Configurar la variable dinámica `VITE_API_URL` apuntando al enlace público generado por el backend en Render.

---

## 🎉 Estado Actual (Release Final Pre-Despliegue)
El equipo ha completado todos los módulos requeridos, implementando un estándar visual premium y una arquitectura frontal robusta (tipos centralizados, llamadas de red con Axios, componentes desacoplados). El código está 100% libre de errores de compilación y listo para ser desplegado en la nube por el encargado de infraestructura.

---
*Documento actualizado automáticamente. Última actualización: Julio 24, 2026.*
