-- RNF-10 · Registro de auditoría con integridad (cadena HMAC-SHA256).
-- init.sql incluye este mismo bloque; este archivo es para bases de datos ya creadas.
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
