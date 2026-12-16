-- =============================================================================
--  Migración 001 · Seguridad (RNF-08 y RNF-14)
--  Idempotente: se puede ejecutar varias veces sin error ni pérdida de datos.
--    - Base nueva:      npm run db:init   (init.sql + todas las migraciones)
--    - Base existente:  npm run db:migrate
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Usuario: versión de credenciales + estado del segundo factor
-- -----------------------------------------------------------------------------
-- token_version (RNF-08): se copia dentro de cada JWT (claim "tv"). Al cambiar
-- la contraseña se incrementa y todos los JWT emitidos antes dejan de valer.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "token_version" INTEGER NOT NULL DEFAULT 0;

-- RNF-14 · TOTP. Los secretos se guardan CIFRADOS con AES-256-GCM (formato v1:iv:tag:cifrado).
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_habilitado"        BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_secreto_cifrado"   TEXT;      -- secreto activo
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_secreto_pendiente" TEXT;      -- en enrolamiento, aún sin confirmar
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_ultimo_paso"       BIGINT;    -- último intervalo de 30 s aceptado (anti-reutilización)
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_intentos_fallidos" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "totp_bloqueado_hasta"   TIMESTAMPTZ(3);

-- -----------------------------------------------------------------------------
-- RNF-08 · Tokens de recuperación de contraseña (un solo uso, con expiración)
-- -----------------------------------------------------------------------------
-- Solo se guarda el HASH SHA-256 del token (64 hex). El token en claro existe
-- únicamente en el correo del usuario: un volcado de la BD no permite usarlo.
CREATE TABLE IF NOT EXISTS "TokenRecuperacion" (
    "id_token"    SERIAL       NOT NULL,
    "id_usuario"  INTEGER      NOT NULL,
    "token_hash"  CHAR(64)     NOT NULL,
    "expira_en"   TIMESTAMPTZ(3) NOT NULL,
    "usado_en"    TIMESTAMPTZ(3),
    "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenRecuperacion_pkey" PRIMARY KEY ("id_token"),
    CONSTRAINT "TokenRecuperacion_token_hash_key" UNIQUE ("token_hash"),
    CONSTRAINT "TokenRecuperacion_hash_formato" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "TokenRecuperacion_id_usuario_fkey" FOREIGN KEY ("id_usuario")
        REFERENCES "Usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "TokenRecuperacion_id_usuario_idx" ON "TokenRecuperacion"("id_usuario");

-- -----------------------------------------------------------------------------
-- RNF-14 · Códigos de respaldo de 2FA (10 por usuario, un solo uso)
-- -----------------------------------------------------------------------------
-- codigo_hash = HMAC-SHA256(clave derivada con HKDF de DATA_ENCRYPTION_KEY, código).
CREATE TABLE IF NOT EXISTS "CodigoRespaldo" (
    "id_codigo"   SERIAL       NOT NULL,
    "id_usuario"  INTEGER      NOT NULL,
    "codigo_hash" CHAR(64)     NOT NULL,
    "usado_en"    TIMESTAMPTZ(3),
    "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodigoRespaldo_pkey" PRIMARY KEY ("id_codigo"),
    CONSTRAINT "CodigoRespaldo_usuario_hash_key" UNIQUE ("id_usuario", "codigo_hash"),
    CONSTRAINT "CodigoRespaldo_id_usuario_fkey" FOREIGN KEY ("id_usuario")
        REFERENCES "Usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE
);
