-- RNF-07 · Para bases de datos creadas antes de este cambio (init.sql ya lo incluye).
-- 1. Normaliza los correos existentes a minúsculas. Si dos cuentas solo se diferencian
--    en mayúsculas, el paso 2 falla: hay que resolver esos duplicados a mano.
UPDATE "Usuario" SET correo = lower(trim(correo)) WHERE correo <> lower(trim(correo));
-- 2. Impide registrar de nuevo el mismo correo con otras mayúsculas.
CREATE UNIQUE INDEX IF NOT EXISTS "Usuario_correo_lower_key" ON "Usuario"(lower("correo"));
