-- SEN · vuelta atrás de 2026-12-18_altas_prueba.sql. NO se aplica en el build.
-- Primero conviene solo revertir el código (desplegar la versión anterior): las tablas nuevas no estorban a la app vieja.
-- Usar este archivo solo si se decide borrar todo lo de las altas de prueba. Es irreversible: borra el registro de altas,
-- el directorio de correos de prueba y los días de prueba. Hacer antes un respaldo (rama de Neon).
--
-- Los espacios de cada cuenta de prueba (esquemas prueba_<id>) se borran aparte. Para listarlos:
--   select 'drop schema ' || tenant_schema || ' cascade;' from trial_signups where tenant_schema is not null;
-- Revisar la lista y correr esas sentencias a mano ANTES de este archivo.
--   DATABASE_URL=... node scripts/migrate.mjs db/migrations/2026-12-18_altas_prueba.down.sql

drop table if exists account_directory;
drop table if exists signup_attempts;
drop table if exists trial_signups;
drop table if exists platform_settings;
