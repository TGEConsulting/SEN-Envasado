import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSession, startSession } from "@/lib/auth";
import { DEMO_DOMAIN, isDemo, isRole } from "@/lib/demo";
import { fail } from "@/lib/http";

// Dentro de la empresa de prueba: quien ya entró con un pase válido cambia de rol sin volver a SEN.
export async function GET(req: Request) {
  if (!isDemo()) return fail("No disponible.", 404);
  const s = await getSession();
  if (!s || !s.email.endsWith("@" + DEMO_DOMAIN)) return fail("No autorizado.", 401);
  const url = new URL(req.url);
  const role = url.searchParams.get("rol");
  if (!isRole(role)) return fail("Rol no válido.");
  const rows = await sql()`select id, email, role from users where role = ${role} and email like ${"%@" + DEMO_DOMAIN} and status = 'activo' order by id limit 1`;
  if (!rows[0]) return fail("No hay usuario de prueba para ese rol.", 404);
  await startSession({ uid: Number(rows[0].id), email: rows[0].email, role: rows[0].role });
  return NextResponse.redirect(new URL("/app", url.origin), 303);
}
