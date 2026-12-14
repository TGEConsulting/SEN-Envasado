// Estado del cobro de esta instalación y sincronización con la suscripción de Stripe.
import type Stripe from "stripe";
import { sql } from "./db";
import { missingTable } from "./auth";
import { idOf, planFromProduct } from "./stripe";

type Db = ReturnType<typeof sql>;
export type Billing = {
  customerId: string | null; subscriptionId: string | null; planCode: string | null; status: string | null;
  periodEnd: string | null; cancelAtPeriodEnd: boolean;
};
// Estados en los que ya hay una suscripción viva y no se debe abrir otro pago.
export const LIVE_STATUSES = ["active", "trialing", "past_due", "incomplete", "unpaid", "paused"];

// null si la migración aún no se aplica.
export async function loadBilling(db: Db = sql()): Promise<Billing | null> {
  try {
    const r = (await db`select stripe_customer_id, stripe_subscription_id, plan_code, status, current_period_end, cancel_at_period_end from billing`)[0];
    return {
      customerId: r?.stripe_customer_id ?? null, subscriptionId: r?.stripe_subscription_id ?? null, planCode: r?.plan_code ?? null,
      status: r?.status ?? null, periodEnd: r?.current_period_end ? new Date(r.current_period_end).toISOString() : null,
      cancelAtPeriodEnd: r?.cancel_at_period_end === true,
    };
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

export async function saveCustomer(db: Db, customerId: string) {
  await db`insert into billing (id, stripe_customer_id, updated_at) values (true, ${customerId}, now())
           on conflict (id) do update set stripe_customer_id = excluded.stripe_customer_id, updated_at = now()`;
}

// Lee la suscripción directo de Stripe (no del evento, que puede llegar desordenado) y la guarda.
// Solo cuenta si es del cliente de Stripe de esta instalación. Con la suscripción activa o en prueba,
// el paquete pagado pasa a ser el paquete contratado. Si se cancela o falla el pago no se apaga nada solo:
// queda el estado a la vista del superadmin, que decide.
export async function syncSubscription(db: Db, st: Stripe, subscriptionId: string): Promise<"ignored" | "synced"> {
  const b = await loadBilling(db);
  if (!b?.customerId) return "ignored";
  const sub = await st.subscriptions.retrieve(subscriptionId);
  if (idOf(sub.customer) !== b.customerId) return "ignored";
  const item = sub.items.data[0];
  const prod = idOf(item?.price.product as string | { id: string } | null);
  const planCode = prod ? planFromProduct(prod) : null;
  const known = planCode ? (await db`select code from plans where code = ${planCode}`)[0] : null;
  const periodEnd = item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null;
  const code = known ? planCode : null;

  const qs = [
    db`update billing set stripe_subscription_id = ${sub.id}, plan_code = ${code}, status = ${sub.status},
         current_period_end = ${periodEnd}, cancel_at_period_end = ${sub.cancel_at_period_end}, updated_at = now() where id`,
  ];
  if (code && (sub.status === "active" || sub.status === "trialing")) {
    const cur = (await db`select plan_code from subscription`)[0]?.plan_code ?? null;
    if (cur !== code) {
      qs.push(
        db`insert into subscription (id, plan_code, updated_at) values (true, ${code}, now())
           on conflict (id) do update set plan_code = excluded.plan_code, updated_at = now()`,
        db`insert into audit_log (program, old_value, new_value, reason)
           values ('Plataforma · Paquete contratado', ${cur ?? "Sin paquete"}, ${code}, 'Pago confirmado en Stripe')`,
      );
    }
  }
  await db.transaction(qs);
  return "synced";
}

export async function logBillingAlert(db: Db, what: string, detail: string) {
  await db`insert into audit_log (program, new_value, reason) values (${`Cobranza · ${what}`}, ${detail}, 'Aviso de Stripe')`;
}
