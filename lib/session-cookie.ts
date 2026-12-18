// Cookie de sesión firmada (HMAC). Vive aparte de auth.ts para que lib/db.ts pueda leer de qué cuenta es la sesión
// (instalación principal o cuenta de prueba) sin importar auth.ts.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "sen_session";

export function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Falta SESSION_SECRET (mínimo 32 caracteres).");
  return s;
}
export const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
export const sig = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

// Cada cuenta de prueba tiene su propio esquema de Postgres: prueba_<id del alta>.
export const TENANT_RE = /^prueba_[1-9][0-9]{0,9}$/;
export const isTenant = (t: unknown): t is string => typeof t === "string" && TENANT_RE.test(t);

// t: esquema de la cuenta de prueba; ausente o null = instalación principal.
export type CookiePayload = { uid: number; email: string; role: string; t?: string | null; exp: number };

export function readPayload(raw: string | undefined): CookiePayload | null {
  if (!raw) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const a = Buffer.from(sig(payload)), b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as CookiePayload;
    if (!p.exp || p.exp < Date.now() / 1000) return null;
    if (p.t != null && !isTenant(p.t)) return null;
    return p;
  } catch { return null; }
}

// Fuera de una petición (scripts, build) no hay cookies: se toma la instalación principal.
export async function cookiePayload(): Promise<CookiePayload | null> {
  let raw: string | undefined;
  try { raw = (await cookies()).get(COOKIE)?.value; } catch { return null; }
  return readPayload(raw);
}
