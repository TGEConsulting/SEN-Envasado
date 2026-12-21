// Empresa de prueba: un despliegue aparte (DEMO_MODE=1) con su propia base y datos ficticios.
// El superadmin de la instalación real entra con un enlace firmado (DEMO_SECRET compartido) y elige el rol.
import { createHmac, timingSafeEqual } from "node:crypto";
import { ROLES } from "./domain";
import type { Role } from "./domain";

export const DEMO_DOMAIN = "demo.sen"; // correos de los usuarios ficticios: <rol>@demo.sen
export const isDemo = () => process.env.DEMO_MODE === "1";
export const demoUrl = () => (process.env.DEMO_URL ?? "").replace(/\/+$/, "");
export const demoConfigured = () => !!demoUrl() && !!process.env.DEMO_SECRET;
export const isRole = (r: unknown): r is Role => typeof r === "string" && Object.prototype.hasOwnProperty.call(ROLES, r);

const mac = (data: string) => createHmac("sha256", process.env.DEMO_SECRET ?? "").update(data).digest("base64url");

// Pase de un solo uso corto: rol + vencimiento (2 min), firmado con DEMO_SECRET.
export function signDemoToken(role: Role): string {
  const payload = Buffer.from(JSON.stringify({ role, exp: Math.floor(Date.now() / 1000) + 120 })).toString("base64url");
  return `${payload}.${mac(payload)}`;
}
export function verifyDemoToken(t: string | null): Role | null {
  const secret = process.env.DEMO_SECRET;
  if (!t || !secret || secret.length < 32) return null;
  const [payload, sig] = t.split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(mac(payload)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    return p.exp > Date.now() / 1000 && isRole(p.role) ? p.role : null;
  } catch { return null; }
}
