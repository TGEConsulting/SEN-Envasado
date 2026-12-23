// Portal de clientes de Stripe: cambiar tarjeta, ver facturas, cambiar o cancelar la suscripción.
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { fail } from "@/lib/http";
import { authorize } from "@/lib/access";
import { loadBilling } from "@/lib/billing";
import { stripe, stripeConfigured } from "@/lib/stripe";

export async function POST(req: Request) {
  const s = await authorize(["Administrador"], null);
  if (s instanceof Response) return s;
  if (!stripeConfigured()) return fail("El cobro en línea aún no está configurado.", 503);
  const billing = await loadBilling(sql());
  if (!billing?.customerId) return fail("Todavía no hay un pago registrado.", 409);
  const base = (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const portal = await stripe().billingPortal.sessions.create({ customer: billing.customerId, return_url: `${base}/app/suscripcion` });
  return NextResponse.json({ url: portal.url });
}
