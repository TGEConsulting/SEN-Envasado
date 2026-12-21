// Altas de prueba por cuenta propia: registro, verificación del correo, cuenta aislada y periodo de prueba.
import { readFileSync } from "node:fs";
import path from "node:path";
import { mainDb, type Db } from "./db";
import { missingTable } from "./auth";
import { isTenant } from "./session-cookie";

export const DEFAULT_TRIAL_DAYS = 14;
export const NOT_READY_MSG = "El alta de prueba aún no está disponible. Escríbenos y te damos acceso.";
export const TRIAL_ENDED_MSG = "Tu periodo de prueba terminó. Contrata un paquete en Suscripción para seguir usando SEN.";

// ── esquema de cada cuenta de prueba ──
// Las mismas sentencias que la instalación (db/schema.sql) más las propias de la cuenta (db/tenant.sql).
// Se omite la carga de artículos de ejemplo: son del catálogo del cliente principal.
const split = (text: string) =>
  text.replace(/--[^\n]*/g, "").split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
let stmtCache: string[] | null = null;
export function tenantStatements(): string[] {
  if (!stmtCache) {
    const read = (f: string) => readFileSync(path.join(process.cwd(), "db", f), "utf8");
    stmtCache = [...split(read("schema.sql")).filter((s) => !/^insert\s+into\s+articles\b/i.test(s)), ...split(read("tenant.sql"))];
  }
  return stmtCache;
}

// Crea el esquema de la cuenta con sus tablas y el primer Administrador, todo en una sola transacción.
export async function createTenant(schema: string, admin: { email: string; passwordHash: string }): Promise<number> {
  if (!isTenant(schema)) throw new Error("Cuenta de prueba no válida.");
  const db = mainDb();
  const res = await db.transaction([
    db.query(`create schema if not exists ${schema}`),
    db`select set_config('search_path', ${schema}, true)`,
    ...tenantStatements().map((s) => db.query(s)),
    db`insert into users (email, role, status, password_hash) values (${admin.email}, 'Administrador', 'activo', ${admin.passwordHash})
        on conflict (email) do update set role = 'Administrador', status = 'activo', password_hash = excluded.password_hash returning id`,
  ]);
  return Number((res[res.length - 1] as { id: number }[])[0].id);
}

// ── ajustes ──
export async function trialDays(db: Db = mainDb()): Promise<number> {
  try {
    const v = Number((await db`select value from platform_settings where key = 'trial_days'`)[0]?.value);
    return Number.isInteger(v) && v >= 1 && v <= 365 ? v : DEFAULT_TRIAL_DAYS;
  } catch (e) {
    if (missingTable(e)) return DEFAULT_TRIAL_DAYS;
    throw e;
  }
}

// ── estado de la prueba de una cuenta ──
export type TrialStatus = "pendiente" | "en_prueba" | "vencida" | "contratada";
export type TrialView = { start: string; end: string; daysLeft: number; expired: boolean; contracted: boolean };

export function statusOf(r: { verified_at: unknown; trial_end: unknown; contracted_at: unknown }): TrialStatus {
  if (r.contracted_at) return "contratada";
  if (!r.verified_at || !r.trial_end) return "pendiente";
  return new Date(r.trial_end as string) > new Date() ? "en_prueba" : "vencida";
}

export async function trialFor(schema: string): Promise<TrialView | null> {
  const r = (await mainDb()`select trial_start, trial_end, contracted_at from trial_signups where tenant_schema = ${schema}`)[0];
  if (!r?.trial_end) return null;
  const end = new Date(r.trial_end);
  const ms = end.getTime() - Date.now();
  return {
    start: new Date(r.trial_start).toISOString(), end: end.toISOString(),
    daysLeft: Math.max(0, Math.ceil(ms / 86_400_000)), expired: ms <= 0, contracted: !!r.contracted_at,
  };
}

// Marca la cuenta como contratada (pago confirmado en Stripe o paquete asignado por el superadmin).
export async function markContracted(schema: string, planCode: string) {
  await mainDb()`update trial_signups set contracted_at = coalesce(contracted_at, now()), plan_code = ${planCode}, updated_at = now()
                 where tenant_schema = ${schema}`;
}

// Cuenta de prueba a la que pertenece un correo (dueño o invitado), o null si es de la instalación principal.
export async function tenantOfEmail(email: string): Promise<string | null> {
  try {
    const t = (await mainDb()`select tenant_schema from account_directory where email = ${email}`)[0]?.tenant_schema;
    return isTenant(t) ? t : null;
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

// ── correo único en toda la plataforma ──
// "main": usuario de la instalación principal; un esquema: cuenta de prueba; null: libre.
export async function emailOwner(email: string): Promise<"main" | string | null> {
  if ((await mainDb()`select 1 from users where email = ${email}`)[0]) return "main";
  return tenantOfEmail(email);
}

// ── límites contra abuso ──
export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || req.headers.get("x-real-ip") || "desconocida";

type Kind = "registro" | "codigo" | "verificacion";
// Máximo por hora: registros por IP, códigos por correo, verificaciones por IP.
const LIMITS: Record<Kind, { by: "ip" | "email"; max: number }> = {
  registro: { by: "ip", max: 5 },
  codigo: { by: "email", max: 5 },
  verificacion: { by: "ip", max: 20 },
};
// true si se pasa del límite; si no, cuenta el intento.
export async function overLimit(kind: Kind, ip: string, email: string | null): Promise<boolean> {
  const db = mainDb();
  const { by, max } = LIMITS[kind];
  const key = by === "ip" ? ip : email ?? "";
  const n = Number((await (by === "ip"
    ? db`select count(*)::int as n from signup_attempts where kind = ${kind} and ip = ${key} and at > now() - interval '1 hour'`
    : db`select count(*)::int as n from signup_attempts where kind = ${kind} and email = ${key} and at > now() - interval '1 hour'`))[0].n);
  if (n >= max) return true;
  await db.transaction([
    db`insert into signup_attempts (kind, ip, email) values (${kind}, ${ip}, ${email})`,
    db`delete from signup_attempts where at < now() - interval '1 day'`,
  ]);
  return false;
}

// ── validación de datos ──
export const cleanText = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
// Teléfono: 10 dígitos de México (se guarda como +52…) o número internacional con + y código de país (8 a 15 dígitos).
export function normPhone(v: unknown): string | null {
  const raw = String(v ?? "").trim();
  const digits = raw.replace(/[\s().-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  if (/^\d{10}$/.test(digits)) return `+52${digits}`;
  return null;
}
