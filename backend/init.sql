-- Script de inicialización de Base de Datos para MotoCare (PostgreSQL)
-- Tablas de seguridad (migrations/001): se recrean después de init.sql
DROP TABLE IF EXISTS "CodigoRespaldo" CASCADE;
DROP TABLE IF EXISTS "TokenRecuperacion" CASCADE;
DROP TABLE IF EXISTS "Auditoria" CASCADE;
DROP TABLE IF EXISTS "ResenaProducto" CASCADE;
DROP TABLE IF EXISTS "ProductoCompatibilidad" CASCADE;
DROP TABLE IF EXISTS "MantenimientoUsuario" CASCADE;
DROP TABLE IF EXISTS "MotoUsuario" CASCADE;
DROP TABLE IF EXISTS "CatalogoMoto" CASCADE;
DROP TABLE IF EXISTS "DetallePedido" CASCADE;
DROP TABLE IF EXISTS "Pedido" CASCADE;
DROP TABLE IF EXISTS "Producto" CASCADE;
DROP TABLE IF EXISTS "Categoria" CASCADE;
DROP TABLE IF EXISTS "DireccionUsuario" CASCADE;
DROP TABLE IF EXISTS "Usuario" CASCADE;

DROP TYPE IF EXISTS "RolUsuario" CASCADE;
DROP TYPE IF EXISTS "EstadoUsuario" CASCADE;
DROP TYPE IF EXISTS "EstadoModeracion" CASCADE;
DROP TYPE IF EXISTS "EstadoPedido" CASCADE;
DROP TYPE IF EXISTS "EstadoMantenimiento" CASCADE;

-- ENUMS
CREATE TYPE "RolUsuario" AS ENUM ('Comprador', 'Vendedor', 'Admin');
CREATE TYPE "EstadoUsuario" AS ENUM ('Activo', 'Pendiente', 'Suspendido');
CREATE TYPE "EstadoModeracion" AS ENUM ('Aprobado', 'Pendiente');
CREATE TYPE "EstadoPedido" AS ENUM ('Pendiente', 'En_Camino', 'Entregado');
CREATE TYPE "EstadoMantenimiento" AS ENUM ('Pendiente', 'Realizado');

-- TABLAS

CREATE TABLE "Usuario" (
    "id_usuario" SERIAL NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL,
    "estado" "EstadoUsuario" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_hasta" TIMESTAMPTZ(3),

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id_usuario")
);
CREATE UNIQUE INDEX "Usuario_correo_key" ON "Usuario"("correo");
-- RNF-07: el correo es único sin importar mayúsculas (Maria@x.com y maria@x.com son la misma cuenta)
CREATE UNIQUE INDEX "Usuario_correo_lower_key" ON "Usuario"(lower("correo"));

CREATE TABLE "DireccionUsuario" (
    "id_direccion" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "direccion_completa" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "es_principal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DireccionUsuario_pkey" PRIMARY KEY ("id_direccion"),
    CONSTRAINT "DireccionUsuario_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "Usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Categoria" (
    "id_categoria" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id_categoria")
);

CREATE TABLE "Producto" (
    "id_producto" SERIAL NOT NULL,
    "id_vendedor" INTEGER NOT NULL,
    "id_categoria" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "stock" INTEGER NOT NULL,
    "imagen_url" TEXT,
    "estado_moderacion" "EstadoModeracion" NOT NULL,

    CONSTRAINT "Producto_pkey" PRIMARY KEY ("id_producto"),
    CONSTRAINT "Producto_id_vendedor_fkey" FOREIGN KEY ("id_vendedor") REFERENCES "Usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Producto_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "Categoria"("id_categoria") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Pedido" (
    "id_pedido" SERIAL NOT NULL,
    "id_comprador" INTEGER NOT NULL,
    "fecha_pedido" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoPedido" NOT NULL,
    "direccion_envio" TEXT NOT NULL,
    "total_pago" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id_pedido"),
    CONSTRAINT "Pedido_id_comprador_fkey" FOREIGN KEY ("id_comprador") REFERENCES "Usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "DetallePedido" (
    "id_detalle" SERIAL NOT NULL,
    "id_pedido" INTEGER NOT NULL,
    "id_producto" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precio_unitario" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "DetallePedido_pkey" PRIMARY KEY ("id_detalle"),
    CONSTRAINT "DetallePedido_id_pedido_fkey" FOREIGN KEY ("id_pedido") REFERENCES "Pedido"("id_pedido") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DetallePedido_id_producto_fkey" FOREIGN KEY ("id_producto") REFERENCES "Producto"("id_producto") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "CatalogoMoto" (
    "id_catalogo_moto" SERIAL NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "cilindraje" INTEGER NOT NULL,

    CONSTRAINT "CatalogoMoto_pkey" PRIMARY KEY ("id_catalogo_moto")
);

CREATE TABLE "MotoUsuario" (
    "id_moto_usuario" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_catalogo_moto" INTEGER NOT NULL,
    "kilometraje_actual" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MotoUsuario_pkey" PRIMARY KEY ("id_moto_usuario"),
    CONSTRAINT "MotoUsuario_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "Usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MotoUsuario_id_catalogo_moto_fkey" FOREIGN KEY ("id_catalogo_moto") REFERENCES "CatalogoMoto"("id_catalogo_moto") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "MantenimientoUsuario" (
    "id_mantenimiento" SERIAL NOT NULL,
    "id_moto_usuario" INTEGER NOT NULL,
    "tipo_mantenimiento" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "estado" "EstadoMantenimiento" NOT NULL,
    "fecha_mantenimiento" DATE NOT NULL,
    "costo" DECIMAL(10,2) NOT NULL,
    "proximo_kilometraje" INTEGER,

    CONSTRAINT "MantenimientoUsuario_pkey" PRIMARY KEY ("id_mantenimiento"),
    CONSTRAINT "MantenimientoUsuario_id_moto_usuario_fkey" FOREIGN KEY ("id_moto_usuario") REFERENCES "MotoUsuario"("id_moto_usuario") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "ProductoCompatibilidad" (
    "id_producto" INTEGER NOT NULL,
    "id_catalogo_moto" INTEGER NOT NULL,

    CONSTRAINT "ProductoCompatibilidad_pkey" PRIMARY KEY ("id_producto","id_catalogo_moto"),
    CONSTRAINT "ProductoCompatibilidad_id_producto_fkey" FOREIGN KEY ("id_producto") REFERENCES "Producto"("id_producto") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductoCompatibilidad_id_catalogo_moto_fkey" FOREIGN KEY ("id_catalogo_moto") REFERENCES "CatalogoMoto"("id_catalogo_moto") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "ResenaProducto" (
    "id_resena" SERIAL NOT NULL,
    "id_comprador" INTEGER NOT NULL,
    "id_producto" INTEGER NOT NULL,
    "calificacion" INTEGER NOT NULL,
    "comentario" TEXT,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResenaProducto_pkey"
        PRIMARY KEY ("id_resena"),

    CONSTRAINT "ResenaProducto_id_comprador_fkey"
        FOREIGN KEY ("id_comprador")
        REFERENCES "Usuario"("id_usuario")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "ResenaProducto_id_producto_fkey"
        FOREIGN KEY ("id_producto")
        REFERENCES "Producto"("id_producto")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "ResenaProducto_calificacion_check"
        CHECK ("calificacion" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "ResenaProducto_producto_comprador_key"
ON "ResenaProducto" ("id_producto", "id_comprador");

-- RNF-10 · Registro de auditoría con integridad (cadena HMAC-SHA256).
--
-- Los campos firmados se guardan como TEXT, tal como se firmaron: con JSONB o INET,
-- PostgreSQL reordenaría o normalizaría los valores y la verificación fallaría sin que
-- nadie hubiera tocado nada.
CREATE TABLE IF NOT EXISTS "Auditoria" (
    "id" SERIAL NOT NULL,
    "fecha" TEXT NOT NULL,
    "id_usuario" INTEGER,
    "correo" TEXT,
    "accion" TEXT NOT NULL,
    "recurso" TEXT,
    "id_recurso" TEXT,
    "resultado" TEXT NOT NULL CHECK ("resultado" IN ('EXITO', 'FALLO', 'DENEGADO')),
    "ip" TEXT NOT NULL,
    "user_agent" TEXT NOT NULL,
    "detalle" TEXT,
    "hmac_prev" CHAR(64) NOT NULL,
    "hmac" CHAR(64) NOT NULL,
    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);
-- Sin llave foránea a "Usuario": el registro debe sobrevivir aunque el usuario se borre.
CREATE INDEX IF NOT EXISTS "Auditoria_id_usuario_idx" ON "Auditoria"("id_usuario");
CREATE INDEX IF NOT EXISTS "Auditoria_accion_idx" ON "Auditoria"("accion");

-- Solo inserción: ni la aplicación ni un error humano pueden modificar o borrar registros.
-- Un superusuario puede desactivar el trigger; en ese caso lo delata la cadena HMAC.
CREATE OR REPLACE FUNCTION auditoria_solo_insercion() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'La tabla "Auditoria" es de solo inserción: no se permite %', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS auditoria_sin_cambios ON "Auditoria";
CREATE TRIGGER auditoria_sin_cambios
    BEFORE UPDATE OR DELETE ON "Auditoria"
    FOR EACH ROW EXECUTE FUNCTION auditoria_solo_insercion();

DROP TRIGGER IF EXISTS auditoria_sin_truncate ON "Auditoria";
CREATE TRIGGER auditoria_sin_truncate
    BEFORE TRUNCATE ON "Auditoria"
    FOR EACH STATEMENT EXECUTE FUNCTION auditoria_solo_insercion();
