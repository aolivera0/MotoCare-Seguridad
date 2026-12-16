-- Migración: bloqueo de cuenta por intentos fallidos (anti fuerza bruta)
-- Agrega el contador de intentos y la marca de tiempo de bloqueo a "Usuario".
-- Idempotente: usa IF NOT EXISTS para poder re-aplicarse sin error.

ALTER TABLE "Usuario"
    ADD COLUMN IF NOT EXISTS "intentos_fallidos" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Usuario"
    ADD COLUMN IF NOT EXISTS "bloqueado_hasta" TIMESTAMP(3) NULL;
