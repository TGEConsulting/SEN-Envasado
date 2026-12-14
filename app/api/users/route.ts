import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { missingTable, normEmail, validEmail } from "@/lib/auth";
import { authorize } from "@/lib/access";
import { ROLES } from "@/lib/domain";

const admin = () => authorize(["Administrador"], "usuarios");

// Ids de superadmins (vacío si la migración de paquetes aún no se aplica).
async function superadminIds(db: ReturnType<typeof sql>) {
  try { return new Set((await db`select user_id from superadmins`).map((r) => Number(r.user_id))); }
  catch (e) { if (missingTable(e)) return new Set<number>(); throw e; }
}

export async function GET() {
  const s = await admin();
  if (s instanceof Response) return s;
  const db = sql();
  const [rows, supers] = await Promise.all([db`select id, email, role, status from users order by created_at`, superadminIds(db)]);
  return NextResponse.json({ users: rows.map((u) => ({ ...u, superadmin: supers.has(Number(u.id)) })) });
}

export async function POST(req: Request) {
  const s = await admin();
  if (s instanceof Response) return s;
  const b = await body(req);
  const email = normEmail(b.email), role = String(b.role ?? "");
  if (!validEmail(email)) return fail("Escribe un correo válido.");
  if (!(role in ROLES)) return fail("Rol no válido.");
  const rows = await sql()`insert into users (email, role) values (${email}, ${role}) on conflict (email) do nothing returning id`;
  return rows[0] ? NextResponse.json({ ok: true }) : fail("Ese correo ya tiene una invitación o cuenta.", 409);
}

export async function DELETE(req: Request) {
  const s = await admin();
  if (s instanceof Response) return s;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return fail("Usuario no válido.");
  if (id === s.uid) return fail("No puedes quitarte a ti mismo.");
  const db = sql();
  // Un administrador del cliente no puede quitar al superadmin de la plataforma.
  if (!s.superadmin && (await superadminIds(db)).has(id)) return fail("Esa cuenta es de soporte de la plataforma y no se puede quitar.", 403);
  await db`delete from users where id = ${id}`;
  return NextResponse.json({ ok: true });
}
