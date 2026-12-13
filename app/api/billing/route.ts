// Estado de la suscripción de esta instalación y paquetes que se pueden contratar (Administrador o superadmin).
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { authorize } from "@/lib/access";
import { loadPlans } from "@/lib/plans";
import { loadBilling } from "@/lib/billing";
import { stripeConfigured } from "@/lib/stripe";

export async function GET() {
  const s = await authorize(["Administrador"], null);
  if (s instanceof Response) return s;
  const db = sql();
  const [plans, billing, sub] = await Promise.all([
    loadPlans(db, true), loadBilling(db),
    db`select plan_code from subscription`.catch(() => []),
  ]);
  return NextResponse.json({
    ready: !!plans && !!billing, stripe: stripeConfigured(),
    plans: plans ?? [], billing, current: sub[0]?.plan_code ?? null,
  });
}
