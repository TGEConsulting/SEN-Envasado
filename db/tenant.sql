-- SEN · tablas que solo tienen las cuentas de prueba (esquema prueba_<id>), además de db/schema.sql.
-- Se aplica al crear cada cuenta y en cada build (scripts/migrate.mjs), con search_path fijado al esquema de la cuenta.
-- Es idempotente. Los paquetes y sus módulos son los de la plataforma (public): aquí se ven como vistas de solo lectura.
-- Ojo para migraciones futuras: estas vistas dependen de public.plans y public.plan_modules. Agregar columnas allá
-- no estorba (el build vuelve a crear las vistas), pero quitar o cambiar el tipo de una columna exige primero
-- borrar las vistas en cada esquema prueba_<id> y volver a crearlas.

create or replace view plans as select * from public.plans;
create or replace view plan_modules as select * from public.plan_modules;

-- Paquete contratado por esta cuenta (una sola fila). Sin fila = en prueba o con la prueba vencida.
create table if not exists subscription (
  id         boolean primary key default true check (id),
  plan_code  text not null references public.plans(code),
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);

create table if not exists module_overrides (
  module     text primary key check (module in ('tablero','envasado','captura','datos','importacion','focos','tendencia','reportes','bitacora','configuracion','usuarios')),
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);

create table if not exists billing (
  id                     boolean primary key default true check (id),
  stripe_customer_id     text unique,
  stripe_subscription_id text,
  plan_code              text references public.plans(code) on delete set null,
  status                 text,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  updated_at             timestamptz not null default now()
);
