// Webhook de Stripe: mantiene al día la suscripción (altas, renovaciones, pagos fallidos, cancelaciones)
// y avisa de disputas, reembolsos y alertas de fraude. La firma se verifica antes de leer nada.
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { sql } from "@/lib/db";
import { fail } from "@/lib/http";
import { loadBilling, logBillingAlert, syncSubscription } from "@/lib/billing";
import { idOf, stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return fail("Webhook no configurado.", 503);
  const st = stripe();
  const raw = await req.text();
  let event: Stripe.Event;
  try { event = st.webhooks.constructEvent(raw, req.headers.get("stripe-signature") ?? "", secret); }
  catch { return fail("Firma no válida.", 400); }

  const db = sql();
  if ((await db`select 1 from stripe_events where id = ${event.id}`)[0]) return NextResponse.json({ received: true, duplicate: true });

  // Una disputa, reembolso o alerta de fraude se resuelve a su cargo → cliente; solo cuenta si es el cliente de esta instalación.
  const alertFor = async (chargeRef: string | { id: string } | null, what: string, detail: string) => {
    const b = await loadBilling(db);
    const chargeId = idOf(chargeRef);
    if (!b?.customerId || !chargeId) return;
    const charge = await st.charges.retrieve(chargeId);
    if (idOf(charge.customer as string | { id: string } | null) === b.customerId) await logBillingAlert(db, what, detail);
  };

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const cs = event.data.object;
      const sub = idOf(cs.subscription as string | { id: string } | null);
      if (cs.mode === "subscription" && sub) await syncSubscription(db, st, sub);
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await syncSubscription(db, st, event.data.object.id);
      break;
    case "invoice.paid":
    case "invoice.payment_failed": {
      const inv = event.data.object;
      const sub = idOf(inv.parent?.subscription_details?.subscription ?? null);
      if (sub) await syncSubscription(db, st, sub);
      if (event.type === "invoice.payment_failed") {
        const b = await loadBilling(db);
        if (b?.customerId && idOf(inv.customer as string | { id: string } | null) === b.customerId)
          await logBillingAlert(db, "Pago fallido", `No se pudo cobrar ${(inv.amount_due / 100).toFixed(2)} ${inv.currency.toUpperCase()}`);
      }
      break;
    }
    case "charge.dispute.created":
      await alertFor(event.data.object.charge, "Disputa", `Disputa abierta por ${(event.data.object.amount / 100).toFixed(2)} ${event.data.object.currency.toUpperCase()}`);
      break;
    case "charge.refunded":
      await alertFor(event.data.object.id, "Reembolso", `Reembolso de ${(event.data.object.amount_refunded / 100).toFixed(2)} ${event.data.object.currency.toUpperCase()}`);
      break;
    case "radar.early_fraud_warning.created":
      await alertFor(event.data.object.charge, "Alerta de fraude", "Stripe avisó de un posible fraude en un cobro");
      break;
    default:
      break;
  }
  await db`insert into stripe_events (id, type) values (${event.id}, ${event.type}) on conflict (id) do nothing`;
  return NextResponse.json({ received: true });
}
