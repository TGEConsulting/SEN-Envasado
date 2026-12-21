import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { startSession } from "@/lib/auth";
import { DEMO_DOMAIN, isDemo, verifyDemoToken } from "@/lib/demo";
import { fail } from "@/lib/http";

// Solo en el despliegue de prueba: valida el pase firmado y abre sesión como el usuario ficticio de ese rol.
export async function GET(req: Request) {
  if (!isDemo()) return fail("No disponible.", 404);
  const url = new URL(req.url);
  const role = verifyDemoToken(url.searchParams.get("t"));
  if (!role) return fail("El enlace venció. Vuelve a entrar desde SEN.", 401);
  const rows = await sql()`select id, email, role from users where role = ${role} and email like ${"%@" + DEMO_DOMAIN} and status = 'activo' order by id limit 1`;
  if (!rows[0]) return fail("No hay usuario de prueba para ese rol.", 404);
  await startSession({ uid: Number(rows[0].id), email: rows[0].email, role: rows[0].role });
  return NextResponse.redirect(new URL("/app", url.origin), 303);
}
