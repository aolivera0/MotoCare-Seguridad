# 🏍️ MotoCare — Plataforma E-Commerce de Repuestos y Mantenimiento

**Asignatura:** Ingeniería de Software II (Semestre 2026-I)  
**Universidad:** Universidad Nacional de Colombia  
**Profesores:** Ing. Liliana Marcela Olarte, M.Sc. | Ing. Carlos Andrés Sierra, M.Sc.

## 👥 Equipo de Trabajo
* Heider Hailober Navarro Quintero
* Angel Humberto Olivera Pinzón
* Maicol Garzón Melo
* Kevin Andrés Dussán Ruiz
* Jepherson Brian Torres Cruz

---

## 📋 Resumen del Proyecto

Este repositorio contiene el código fuente, la implementación funcional (Release 2.0) y los artefactos de arquitectura de **MotoCare**, un sistema integral diseñado para revolucionar la compra de repuestos y la gestión de mantenimiento de motocicletas.

### 1. 🏗️ Arquitectura del Sistema
Diseño basado en una arquitectura Cliente-Servidor de 3 capas (Frontend SPA, Backend API REST, y Persistencia), integrada con servicios externos críticos para el negocio (pagos, correos, almacenamiento).
* **Decisiones Tecnológicas:** React.js, Node.js + Express, PostgreSQL, Amazon S3, MercadoPago y SendGrid.

```mermaid
graph TD
    %% Estilos de las cajas
    classDef frontend fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#0D47A1;
    classDef backend fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#1B5E20;
    classDef database fill:#FFF3E0,stroke:#E65100,stroke-width:2px,color:#E65100;
    classDef external fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px,color:#4A148C;

    %% 1. CAPA DE PRESENTACIÓN
    subgraph Capa_Presentacion ["1. Capa de Presentación (Frontend)"]
        UI["Aplicación Web SPA<br/>[React.js]"]:::frontend
    end

    Actor_Comprador((👤 Comprador)) -->|Usa| UI
    Actor_Vendedor((👤 Vendedor)) -->|Usa| UI

    %% 2. CAPA DE LÓGICA DE NEGOCIO
    subgraph Capa_Negocio ["2. Capa de Lógica de Negocio (Backend)"]
        Gateway["API Gateway / Enrutador<br/>[Node.js + Express]"]:::backend
        
        Auth["Auth Service<br/>(Seguridad JWT)"]:::backend
        Catalogo["Motor de Compatibilidad<br/>& Catálogo"]:::backend
        Pedidos["Gestor de Pedidos<br/>& Inventario"]:::backend
        Worker["Worker Mantenimiento PRO<br/>[Node.js Background Process]"]:::backend
    end

    UI <-->|HTTPS / JSON| Gateway
    Gateway --> Auth
    Gateway --> Catalogo
    Gateway --> Pedidos

    %% 3. CAPA DE PERSISTENCIA
    subgraph Capa_Persistencia ["3. Capa de Persistencia de Datos"]
        DB[("Base de Datos Relacional<br/>[PostgreSQL]")]:::database
        Storage[("Object Storage Imágenes<br/>[Amazon S3]")]:::database
    end

    Auth -->|CRUD Usuarios| DB
    Catalogo -->|Consulta Cruce Moto-Repuesto| DB
    Pedidos -->|Transacciones ACID| DB
    Worker -->|Revisa Kilometrajes| DB

    Catalogo -->|Sube/Lee URLs| Storage

    %% 4. CAPA DE SERVICIOS EXTERNOS
    subgraph Capa_Externa ["4. Integraciones Externas (APIs)"]
        EmailService[["Servicio Transaccional<br/>[SendGrid API]"]]:::external
        PaymentGateway[["Pasarela de Pagos<br/>[MercadoPago API]"]]:::external
    end

    Auth -.->|F-04: Recuperación Clave| EmailService
    Pedidos -.->|F-21: Cambio Estado| EmailService
    Worker -.->|F-24: Alerta Mantenimiento| EmailService

    Pedidos -.->|F-19: Validación de Transacción| PaymentGateway
```

### 2. 🗄️ Modelo de Base de Datos Relacional
Esquema optimizado para comercio electrónico con integridad transaccional, historización de precios en compras y un motor de compatibilidad avanzado mediante llaves compuestas.

```mermaid
erDiagram
    %% 1. TABLAS MAESTRAS (Nivel Superior)
    Usuarios {
        int id_usuario PK
        string nombres
        string apellidos
        string correo UK
        string password_hash
        string rol "Comprador, Vendedor, Admin"
        string estado "Activo, Pendiente, Suspendido"
        datetime created_at
    }

    Categorias {
        int id_categoria PK
        string nombre
    }

    Catalogo_Motos {
        int id_catalogo_moto PK
        string marca
        string modelo
        int anio
        int cilindraje
    }

    %% 2. RELACIONES DE USUARIO (Nivel Medio 1)
    Usuarios ||--o{ Direcciones_Usuario : "tiene"
    Direcciones_Usuario {
        int id_direccion PK
        int id_usuario FK
        string direccion_completa
        string ciudad
        boolean es_principal
    }

    %% 3. FLUJO DE MOTOS Y MANTENIMIENTO (Nivel Medio 2)
    Usuarios ||--o{ Motos_Usuario : "registra"
    Catalogo_Motos ||--o{ Motos_Usuario : "define el modelo"
    Motos_Usuario {
        int id_moto_usuario PK
        int id_usuario FK
        int id_catalogo_moto FK
        int kilometraje_actual
        datetime updated_at
    }

    Motos_Usuario ||--o{ Mantenimiento_Usuario : "requiere"
    Mantenimiento_Usuario {
        int id_mantenimiento PK
        int id_moto_usuario FK
        string tipo_mantenimiento
        text descripcion
        string estado "Pendiente, Realizado"
        date fecha_mantenimiento
        decimal costo
        int proximo_kilometraje
    }

    %% 4. FLUJO DE PRODUCTOS (Nivel Medio 3)
    Usuarios ||--o{ Productos : "publica (Vendedor)"
    Categorias ||--o{ Productos : "pertenece a"
    Productos {
        int id_producto PK
        int id_vendedor FK
        int id_categoria FK
        string nombre
        decimal precio
        int stock
        string estado_moderacion "Aprobado, Pendiente"
    }

    Catalogo_Motos ||--o{ Producto_Compatibilidad : "es compatible"
    Productos ||--o{ Producto_Compatibilidad : "aplica para"
    Producto_Compatibilidad {
        int id_producto PK, FK
        int id_catalogo_moto PK, FK
    }

    %% 5. FLUJO DE VENTAS (Nivel Inferior)
    Usuarios ||--o{ Pedidos : "realiza (Comprador)"
    Pedidos {
        int id_pedido PK
        int id_comprador FK
        datetime fecha_pedido
        string estado "Pendiente, En_Camino, Entregado"
        string direccion_envio
        decimal total_pago
    }

    Pedidos ||--|{ Detalle_Pedido : "contiene"
    Productos ||--o{ Detalle_Pedido : "se incluye en"
    Detalle_Pedido {
        int id_detalle PK
        int id_pedido FK
        int id_producto FK
        int cantidad
        decimal precio_unitario
    }
```

### 3. 🧩 Diagrama de Clases (UML)
Modelo de clases orientado a objetos que refleja la lógica de negocio, incluyendo la herencia de usuarios y las interacciones del Módulo de Mantenimiento PRO.

```plantuml
@startuml
skinparam classAttributeIconSize 0

' --- DOMINIO DE USUARIOS ---
abstract class Usuario {
  - idUsuario: int
  - correo: String
  - passwordHash: String
  - nombres: String
  - apellidos: String
  - estado: EstadoUsuario
  - fechaRegistro: Date
  + iniciarSesion(correo, pass): TokenJWT
  + recuperarContrasena(correo): void
}

class Comprador {
  + registrarMoto(idCatalogo, km): MotocicletaUsuario
  + agregarAlCarrito(producto, cantidad): void
  + realizarPedido(direccionEnvio): Pedido
  + dejarResena(producto, calificacion): void
}

class Vendedor {
  - estadoAprobacion: Boolean
  + solicitarAprobacion(): void
  + publicarProducto(datosProducto): Producto
  + actualizarStock(idProducto, cantidad): void
  + gestionarPedido(idPedido, nuevoEstado): void
}

class Administrador {
  + aprobarVendedor(idVendedor): void
  + moderarProducto(idProducto, estado): void
  + gestionarCatalogoMotos(motoCatalogo): void
}

Usuario <|-- Comprador
Usuario <|-- Vendedor
Usuario <|-- Administrador

' --- DOMINIO DE MOTOS Y MANTENIMIENTO ---
class CatalogoMoto {
  - idCatalogo: int
  - marca: String
  - modelo: String
  - anio: int
  - cilindraje: int
}

class MotocicletaUsuario {
  - idMotoUsuario: int
  - kilometrajeActual: int
  - ultimaActualizacion: Date
  + actualizarKilometraje(nuevoKm): void
  + obtenerProximosMantenimientos(): List<Mantenimiento>
}

class MantenimientoPro {
  - idMantenimiento: int
  - tipoMantenimiento: String
  - descripcion: String
  - kmObjetivo: int
  - estado: EstadoMantenimiento
  + calcularProximoKm(reglaBase): int
  + enviarAlertaCorreo(): void
}

' --- DOMINIO DE PRODUCTOS Y PEDIDOS ---
class Producto {
  - idProducto: int
  - nombre: String
  - descripcion: String
  - precio: double
  - stock: int
  - estadoModeracion: EstadoModeracion
  + verificarCompatibilidad(idCatalogoMoto): boolean
  + disminuirStock(cantidad): void
}

class Pedido {
  - idPedido: int
  - fecha: Date
  - estado: EstadoPedido
  - direccionEnvio: String
  - totalPago: double
  + validarPago(): boolean
  + cambiarEstado(nuevoEstado): void
}

class DetallePedido {
  - idDetalle: int
  - cantidad: int
  - precioUnitario: double
  + calcularSubtotal(): double
}

class CarritoSesion {
  - idSesion: String
  - fechaCreacion: Date
  + calcularTotal(): double
  + vaciar(): void
}

' --- RELACIONES ---
Comprador "1" --> "0..*" MotocicletaUsuario : posee
MotocicletaUsuario "*" --> "1" CatalogoMoto : es del modelo
MotocicletaUsuario "1" --> "*" MantenimientoPro : requiere

Vendedor "1" --> "*" Producto : publica
Producto "*" --> "*" CatalogoMoto : es compatible con (F-10)

Comprador "1" --> "0..1" CarritoSesion : usa
CarritoSesion "1" o-- "*" Producto : contiene (temporal)

Comprador "1" --> "*" Pedido : realiza
Pedido "1" *-- "1..*" DetallePedido : compuesto de
DetallePedido "*" --> "1" Producto : refiere a

@enduml
```

### 4. 📇 Tarjetas CRC (Clases, Responsabilidades y Colaboradores)
Definición de responsabilidades para las entidades centrales de la aplicación.

**1. MotorCompatibilidad**
* **Responsabilidades:** Filtrar el catálogo de repuestos mostrando solo los compatibles con la moto; Validar la compatibilidad de un producto antes de agregar al carrito; Gestionar la tabla `Producto_Compatibilidad`.
* **Colaboradores:** `CatalogoMoto`, `Producto`, `MotocicletaUsuario`

**2. MantenimientoProWorker**
* **Responsabilidades:** Leer el kilometraje registrado de las motocicletas; Calcular cuándo debe ser el próximo mantenimiento (aceite, frenos); Disparar alertas automáticas; Sugerir repuestos compatibles.
* **Colaboradores:** `MotocicletaUsuario`, `ReglaMantenimiento`, `MotorCompatibilidad`

**3. Producto**
* **Responsabilidades:** Mantener información del repuesto (precio, descripción); Gestionar el stock (disminuir cantidad al vender); Conocer su estado de moderación (Aprobado/Pendiente).
* **Colaboradores:** `Vendedor`, `DetallePedido`

**4. GestorPedidos**
* **Responsabilidades:** Procesar el paso del carrito a compra confirmada; Comunicarse con pasarela de pagos; Congelar precios unitarios en el momento de la venta; Notificar cambios de estado.
* **Colaboradores:** `Comprador`, `Producto`, `PasarelaPagos`

### 5. ✨ Funcionalidades y Entregas Implementadas (Release 2.0)
El sistema actual ya no es solo un diseño, cuenta con las siguientes funcionalidades 100% operativas desarrolladas por el equipo:

* **Integración Cloud (AWS S3):** Almacenamiento y servicio de imágenes de repuestos en tiempo real usando buckets de Amazon S3 (`multipart/form-data`).
* **Pasarela de Pagos (MercadoPago):** Integración nativa del SDK de MercadoPago para la validación y procesamiento del checkout de los compradores.
* **Filtros Inteligentes de Catálogo:** Búsqueda avanzada y cruce de compatibilidad automático. El sistema detecta qué motos tiene el usuario en "Mi Garaje" y oculta los repuestos que no le sirven.
* **Sistema de Reseñas (Reviews):** Los compradores pueden calificar los productos (1 a 5 estrellas) con comentarios, afectando el rating global del repuesto de forma dinámica.
* **Roles y Paneles de Control (Dashboards):**
  * **Comprador:** Mi Garaje, Historial de Compras, Carrito de Compras.
  * **Vendedor:** Mis Ventas, Mis Productos, Formulario de Publicación de Repuestos (con matriz de compatibilidad).
  * **Administrador:** Dashboard estadístico y moderación de catálogo/usuarios.
* **UI/UX Moderna:** Interfaz *Responsive* (menú hamburguesa), modales dinámicos, carga asíncrona, y notificaciones interactivas usando React y TailwindCSS.

### 6. ⚙️ Procesos de Negocio (BPMN)
Modelado de los flujos críticos del sistema.
* **Proceso Modelado:** Proceso de Compra con Validación de Compatibilidad Inteligente.
* **Estado:** Totalmente implementado en el flujo de `Checkout` y `Catalogo`.

### 7. 📱 UI y Experiencia de Usuario
Diseño de interfaz de usuario enfocado en la experiencia del comprador y el panel del vendedor.
* **Estado:** Interfaz completamente desarrollada y viva en el directorio `/frontend` usando Vite, React, Zustand y Tailwind CSS.

---
*Desarrollado para la fase de Implementación y Diseño del Proyecto de Ingeniería de Software II.*

---

### 8. 🔐 Seguridad: RNF-01, RNF-08 y RNF-14

Implementado sobre el análisis de requisitos no funcionales de seguridad. El detalle técnico completo está en [`docs/INFORME-SEGURIDAD.md`](docs/INFORME-SEGURIDAD.md).

| RNF | Qué cambió |
|-----|------------|
| **RNF-01** Gestión segura de secretos | `backend/src/config/env.ts` valida el entorno al arrancar; sin secretos de 256 bits el backend no inicia. `npm run secrets:generate` crea los `.env`. PostgreSQL solo en `127.0.0.1` y sin contraseña fija. `credenciales.txt` eliminado. |
| **RNF-08** Recuperación con tokens de un solo uso | Token aleatorio de 256 bits, en BD solo su SHA-256, vence en 15 min, un solo uso, respuesta idéntica exista o no el correo, y el cambio de clave cierra todas las sesiones (`token_version`). |
| **RNF-14** Doble factor TOTP | RFC 6238 con QR, secreto cifrado con AES-256-GCM, 10 códigos de respaldo, anti-reutilización y bloqueo tras 5 fallos. Obligatorio para Admin; opcional para los demás en **Seguridad**. |

**Puesta en marcha (primera vez o tras actualizar):**

```bash
npm install && (cd backend && npm install) && (cd frontend && npm install)
cd backend && npm run secrets:generate   # crea .env y backend/.env con secretos aleatorios
cd .. && sudo docker compose down -v      # SOLO si ya tenías la BD con la contraseña antigua
sudo docker compose up -d
cd backend && npm run db:init && npm run db:seed
npm run test:security                     # 41 pruebas automatizadas (luego: npm run db:seed)
cd .. && npm run dev
```

> Las cuentas de prueba siguen siendo las del `seed.sql`. Al entrar como Admin por primera vez se pide configurar la app autenticadora. En desarrollo, sin SendGrid, los correos de recuperación se guardan en `backend/.mail-outbox/`.
