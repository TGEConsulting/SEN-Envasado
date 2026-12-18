import { createHash, randomInt, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { tenantDb, sql } from "./db";
import { b64, COOKIE, readPayload, secret, sig } from "./session-cookie";
import type { Role } from "./domain";

const MAX_AGE = 60 * 60 * 12; // 12 h

export const normEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;

// ── contraseñas (scrypt) ──
export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${scryptSync(pw, salt, 64).toString("base64")}`;
}
export function verifyPassword(pw: string, stored: string | null) {
  const [, s, h] = (stored ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==").split("$");
  const expected = Buffer.from(h, "base64");
  const got = scryptSync(pw, Buffer.from(s, "base64"), expected.length || 64);
  return !!stored && got.length === expected.length && timingSafeEqual(got, expected);
}
export const passwordRules = (pw: string) => [
  { ok: pw.length >= 8, t: "Al menos 8 caracteres" },
  { ok: /[A-Za-z]/.test(pw), t: "Una letra" },
  { ok: /\d/.test(pw), t: "Un número" },
];

// ── códigos de activación ──
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const hashCode = (email: string, code: string) =>
  createHash("sha256").update(`${secret()}:${email}:${code}`).digest("hex");

// ── sesión ──
// superadmin: persona de TGE que administra la plataforma (paquetes, precios y módulos). Se da de alta solo por script
// (scripts/grant-superadmin.mjs); ninguna pantalla ni API lo otorga. Dentro de la instalación actúa como Administrador.
// tenant: esquema de la cuenta de prueba (prueba_<id>) o null para la instalación principal.
// En una cuenta de prueba nunca hay superadmin: la tabla superadmins solo existe en la instalación principal.
export type Session = { uid: number; email: string; role: Role; superadmin: boolean; tenant: string | null };

// Postgres 42P01: la tabla no existe (migración de paquetes aún no aplicada).
export const missingTable = (e: unknown) => (e as { code?: string } | null)?.code === "42P01";

export async function startSession(s: Omit<Session, "superadmin" | "tenant"> & { tenant?: string | null }) {
  const { tenant, ...rest } = s;
  const payload = b64(JSON.stringify({ ...rest, t: tenant ?? null, exp: Math.floor(Date.now() / 1000) + MAX_AGE }));
  (await cookies()).set(COOKIE, `${payload}.${sig(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE,
  });
}
export async function endSession() {
  (await cookies()).delete(COOKIE);
}
// Lee la cookie y confirma contra la base que el usuario sigue activo y con el mismo rol.
export async function getSession(): Promise<Session | null> {
  const p = readPayload((await cookies()).get(COOKIE)?.value);
  if (!p) return null;
  try {
    if (p.t) {
      const rows = await tenantDb(p.t)`select id, email, role from users where id = ${p.uid} and status = 'activo'`;
      if (!rows[0]) return null;
      return { uid: Number(rows[0].id), email: rows[0].email, role: rows[0].role as Role, superadmin: false, tenant: p.t };
    }
    const db = sql();
    let rows;
    try {
      rows = await db`select u.id, u.email, u.role, exists (select 1 from superadmins sa where sa.user_id = u.id) as superadmin
                      from users u where u.id = ${p.uid} and u.status = 'activo'`;
    } catch (e) {
      if (!missingTable(e)) throw e;
      rows = await db`select id, email, role, false as superadmin from users where id = ${p.uid} and status = 'activo'`;
    }
    if (!rows[0]) return null;
    const superadmin = rows[0].superadmin === true;
    return { uid: Number(rows[0].id), email: rows[0].email, role: (superadmin ? "Administrador" : rows[0].role) as Role, superadmin, tenant: null };
  } catch { return null; }
}
