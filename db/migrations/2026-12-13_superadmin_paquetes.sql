-- SEN · superadmin, paquetes con precio y módulos por paquete.
-- NO se aplica en el build (scripts/migrate.mjs solo corre db/schema.sql). Aplicar a mano, una vez, cuando se apruebe:
--   DATABASE_URL=... node scripts/migrate.mjs db/migrations/2026-12-13_superadmin_paquetes.sql
-- Es idempotente: se puede correr más de una vez sin duplicar nada.
-- Mientras no se aplique, la app funciona como antes (todo encendido, sin superadmin).

-- Superadmins de la plataforma (TGE). Solo se dan de alta por script: scripts/grant-superadmin.mjs.
create table if not exists superadmins (
  user_id    bigint primary key references users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  note       text
);

-- Paquetes con su precio por escrito, mensual y anual (el cliente elige). Precio vacío = "Precio por definir".
create table if not exists plans (
  code        text primary key check (code ~ '^[a-z0-9_]{2,32}$'),
  name        text not null check (length(name) between 1 and 60),
  description text,
  price_month_mxn numeric(12,2) check (price_month_mxn is null or price_month_mxn >= 0),
  price_year_mxn  numeric(12,2) check (price_year_mxn is null or price_year_mxn >= 0),
  price_note  text,
  sort_order  integer not null default 0,
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Módulos que incluye cada paquete.
create table if not exists plan_modules (
  plan_code text not null references plans(code) on delete cascade,
  module    text not null check (module in ('tablero','envasado','captura','datos','importacion','focos','tendencia','reportes','bitacora','configuracion','usuarios')),
  primary key (plan_code, module)
);

-- Paquete contratado por esta instalación (una sola fila). Sin fila = sin paquete asignado: todo encendido.
create table if not exists subscription (
  id         boolean primary key default true check (id),
  plan_code  text not null references plans(code),
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);

-- Ajustes del superadmin por instalación: encender o apagar un módulo aunque el paquete diga otra cosa.
create table if not exists module_overrides (
  module     text primary key check (module in ('tablero','envasado','captura','datos','importacion','focos','tendencia','reportes','bitacora','configuracion','usuarios')),
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);

-- Paquetes con los precios aprobados por Edgar el 13 dic 2026 (MXN más IVA; el año vale 10 meses).
-- Son valores iniciales: el superadmin los cambia desde Plataforma.
insert into plans (code, name, description, price_month_mxn, price_year_mxn, price_note, sort_order) values
  ('basico',      'Básico',      'Captura por máquina, programas y tablero del día.',                 1990.00, 19900.00, 'más IVA', 1),
  ('profesional', 'Profesional', 'Todo lo de Básico, más focos, tendencia, reportes y bitácora.',     3990.00, 39900.00, 'más IVA', 2),
  ('empresarial', 'Empresarial', 'Todo lo de Profesional, más importación del programa desde Excel.', 6990.00, 69900.00, 'más IVA', 3)
on conflict (code) do nothing;

insert into plan_modules (plan_code, module)
select p, m from (values
  ('basico','captura'),('basico','datos'),('basico','tablero'),('basico','envasado'),('basico','configuracion'),('basico','usuarios'),
  ('profesional','captura'),('profesional','datos'),('profesional','tablero'),('profesional','envasado'),('profesional','configuracion'),('profesional','usuarios'),
  ('profesional','focos'),('profesional','tendencia'),('profesional','reportes'),('profesional','bitacora'),
  ('empresarial','captura'),('empresarial','datos'),('empresarial','tablero'),('empresarial','envasado'),('empresarial','configuracion'),('empresarial','usuarios'),
  ('empresarial','focos'),('empresarial','tendencia'),('empresarial','reportes'),('empresarial','bitacora'),('empresarial','importacion')
) as v(p, m)
where not exists (select 1 from plan_modules pm where pm.plan_code = v.p)
on conflict do nothing;

-- Cobro con Stripe (suscripción por paquete). Una sola fila: la suscripción de esta instalación.
create table if not exists billing (
  id                     boolean primary key default true check (id),
  stripe_customer_id     text unique,
  stripe_subscription_id text,
  plan_code              text references plans(code) on delete set null,
  status                 text,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  updated_at             timestamptz not null default now()
);

-- Eventos de Stripe ya procesados (para no aplicar dos veces el mismo).
create table if not exists stripe_events (
  id          text primary key,
  type        text not null,
  received_at timestamptz not null default now()
);
