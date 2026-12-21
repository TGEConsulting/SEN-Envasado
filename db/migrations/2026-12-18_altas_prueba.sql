-- SEN · altas de prueba por cuenta propia.
-- NO se aplica en el build. Aplicar a mano, una vez, después de 2026-12-13_superadmin_paquetes.sql:
--   DATABASE_URL=... node scripts/migrate.mjs db/migrations/2026-12-18_altas_prueba.sql
-- Es idempotente. Mientras no se aplique, la página de alta responde que la prueba aún no está disponible
-- y la instalación funciona como antes. El código del PR funciona con o sin esta migración, así que el orden
-- (migración antes o después de publicar) no importa.
-- Solo crea tablas nuevas y vacías: no reescribe ni bloquea tablas con datos. Las llaves foráneas a users y plans
-- toman un candado breve sobre esas tablas (pocas filas). Respaldo antes: rama de Neon desde main.
-- Vuelta atrás: db/migrations/2026-12-18_altas_prueba.down.sql (borra las altas de prueba; ver ahí).
--
-- Cómo queda: estas tablas viven en la instalación principal (esquema public) y solo las lee el superadmin.
-- Cada alta verificada recibe su propio esquema prueba_<id> con las tablas de la app (db/schema.sql + db/tenant.sql),
-- así la cuenta nueva empieza vacía y no ve datos de nadie más.

-- Ajustes de plataforma que edita el superadmin. trial_days: días de prueba para las altas nuevas.
create table if not exists platform_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);
insert into platform_settings (key, value) values ('trial_days', '14'::jsonb) on conflict (key) do nothing;

-- Registro de cada alta de prueba: datos de contacto, verificación del correo, periodo de prueba y si contrató.
create table if not exists trial_signups (
  id              bigserial primary key,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  name            text not null check (length(name) between 2 and 120),
  company         text not null check (length(company) between 2 and 160),
  email           text not null unique check (email = lower(email) and length(email) <= 254),
  phone           text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  code_hash       text,
  code_expires_at timestamptz,
  code_attempts   integer not null default 0,
  codes_sent      integer not null default 0,
  last_code_at    timestamptz,
  verified_at     timestamptz,
  tenant_schema   text unique check (tenant_schema ~ '^prueba_[1-9][0-9]{0,9}$'),
  trial_days      integer check (trial_days between 1 and 365),
  trial_start     timestamptz,
  trial_end       timestamptz,
  contracted_at   timestamptz,
  plan_code       text references plans(code) on delete set null,
  stripe_customer_id text unique
);
create index if not exists trial_signups_created_idx on trial_signups (created_at desc);
create index if not exists trial_signups_plan_idx on trial_signups (plan_code);

-- Directorio de correos de las cuentas de prueba (el dueño y los usuarios que él invite): al iniciar sesión
-- dice en qué cuenta buscar. Un correo vive en una sola cuenta de SEN.
create table if not exists account_directory (
  email         text primary key check (email = lower(email)),
  tenant_schema text not null references trial_signups(tenant_schema) on delete cascade,
  created_at    timestamptz not null default now()
);
create index if not exists account_directory_tenant_idx on account_directory (tenant_schema);

-- Intentos de alta y de verificación, para limitar abusos (se borran solos después de un día).
create table if not exists signup_attempts (
  id    bigserial primary key,
  at    timestamptz not null default now(),
  kind  text not null check (kind in ('registro','codigo','verificacion')),
  ip    text,
  email text
);
create index if not exists signup_attempts_ip_idx on signup_attempts (ip, at);
create index if not exists signup_attempts_email_idx on signup_attempts (email, at);
create index if not exists signup_attempts_at_idx on signup_attempts (at);
