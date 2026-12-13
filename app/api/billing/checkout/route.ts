// Abre el pago de Stripe (Checkout en modo suscripción) para el paquete elegido, al precio vigente que guardó el superadmin.
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { authorize } from "@/lib/access";
import { loadPlans } from "@/lib/plans";
import { LIVE_STATUSES, loadBilling, saveCustomer } from "@/lib/billing";
import { ensurePrice, stripe, stripeConfigured } from "@/lib/stripe";

const baseUrl = (req: Request) => (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");

export async function POST(req: Request) {
  const s = await authorize(["Administrador"], null);
  if (s instanceof Response) return s;
  if (!stripeConfigured()) return fail("El cobro en línea aún no está configurado.", 503);
  const b = await body(req);
  const db = sql();
  const [plans, billing] = await Promise.all([loadPlans(db, true), loadBilling(db)]);
  if (!plans || !billing) return fail("Falta aplicar la migración de paquetes.", 409);
  const plan = plans.find((p) => p.code === String(b.planCode ?? ""));
  if (!plan) return fail("Ese paquete no existe.");
  if (plan.price == null) return fail("Ese paquete aún no tiene precio. Pide una cotización.");
  if (billing.subscriptionId && billing.status && LIVE_STATUSES.includes(billing.status))
    return fail("Ya hay una suscripción. Usa «Administrar pago» para cambiarla o cancelarla.", 409);

  const st = stripe();
  let customer = billing.customerId;
  if (!customer) {
    customer = (await st.customers.create({ email: s.email, description: "SEN · Sistema de Envasado" })).id;
    await saveCustomer(db, customer);
  }
  const price = await ensurePrice(st, plan);
  const tax = process.env.STRIPE_AUTOMATIC_TAX === "1";
  const base = baseUrl(req);
  const session = await st.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price, quantity: 1 }],
    success_url: `${base}/app?pago=ok`,
    cancel_url: `${base}/app?pago=cancelado`,
    locale: "es-419",
    integration_identifier: "sen-suscripcion-qkvzmtra",
    ...(tax ? { automatic_tax: { enabled: true }, customer_update: { address: "auto" as const }, billing_address_collection: "required" as const } : {}),
  });
  if (!session.url) return fail("Stripe no devolvió la página de pago.", 502);
  return NextResponse.json({ url: session.url });
}
