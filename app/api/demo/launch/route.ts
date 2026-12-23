import { NextResponse } from "next/server";
import { authorizeSuperadmin } from "@/lib/access";
import { demoConfigured, demoUrl, isDemo, isRole, signDemoToken } from "@/lib/demo";
import { fail } from "@/lib/http";

// Solo el superadmin de la instalación real: manda al despliegue de la empresa de prueba con el rol elegido.
export async function GET(req: Request) {
  const s = await authorizeSuperadmin();
  if (s instanceof NextResponse) return s;
  if (isDemo() || !demoConfigured()) return fail("La empresa de prueba no está configurada.", 404);
  const role = new URL(req.url).searchParams.get("rol");
  if (!isRole(role)) return fail("Rol no válido.");
  return NextResponse.redirect(`${demoUrl()}/api/demo/enter?t=${encodeURIComponent(signDemoToken(role))}`, 303);
}
