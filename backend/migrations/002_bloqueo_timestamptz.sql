-- Bloqueo de cuenta: bloqueado_hasta pasa a TIMESTAMPTZ, como totp_bloqueado_hasta.
-- El bloqueo se calcula y se compara en la base de datos con CURRENT_TIMESTAMP; con
-- TIMESTAMP sin zona, el valor dependía de la zona horaria de quien lo escribiera
-- (Node en UTC-5 frente a Postgres en UTC) y el bloqueo podía quedar corrido horas.
-- Idempotente: repetir el cambio de tipo no altera nada.

ALTER TABLE "Usuario"
    ALTER COLUMN "bloqueado_hasta" TYPE TIMESTAMPTZ(3);
