// Cliente de Stripe y catálogo de paquetes en Stripe. La llave vive solo en variables de entorno.
import Stripe from "stripe";
import { priceOf, type Period, type PlanView } from "./plan-format";

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;

// Por ahora solo modo de prueba: una llave de modo real se rechaza salvo que STRIPE_LIVE_ENABLED=1.
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Falta STRIPE_SECRET_KEY.");
  if (/^[sr]k_live_/.test(key) && process.env.STRIPE_LIVE_ENABLED !== "1") throw new Error("Stripe en modo real está deshabilitado en SEN.");
  return new Stripe(key, { apiVersion: "2026-11-18.endive", appInfo: { name: "SEN Envasado" } });
}

// Un producto de Stripe por paquete (sen_<clave>); el paquete se recupera del producto de la suscripción.
export const productId = (code: string) => `sen_${code}`;
export const planFromProduct = (id: string) => (id.startsWith("sen_") ? id.slice(4) : null);
export const idOf = (x: string | { id: string } | null | undefined) => (x == null ? null : typeof x === "string" ? x : x.id);

const isCode = (e: unknown, code: string) => (e as { code?: string } | null)?.code === code;

// Precio vigente del paquete en Stripe para el periodo elegido (mensual o anual). Si el superadmin cambió el monto se crea
// un precio nuevo (los precios de Stripe no se editan) y se archiva el anterior del mismo periodo; las suscripciones existentes no cambian solas.
export async function ensurePrice(st: Stripe, plan: PlanView, period: Period): Promise<string> {
  const amount = priceOf(plan, period);
  if (amount == null) throw new Error("El paquete no tiene precio en ese periodo.");
  const cents = Math.round(amount * 100);
  const interval = period === "anual" ? "year" : "month";
  const lookup = `sen_${plan.code}_${interval}_${cents}_mxn`;
  const pid = productId(plan.code);
  const name = `SEN ${plan.name}`;

  let product: Stripe.Product | null = null;
  try { product = await st.products.retrieve(pid); } catch (e) { if (!isCode(e, "resource_missing")) throw e; }
  if (!product) {
    try { product = await st.products.create({ id: pid, name, description: plan.description ?? undefined }); }
    catch (e) { if (!isCode(e, "resource_already_exists")) throw e; product = await st.products.retrieve(pid); }
  } else if (product.name !== name || !product.active) {
    product = await st.products.update(pid, { name, active: true });
  }

  const found = await st.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  let priceId = found.data[0]?.product === pid ? found.data[0].id : null;
  if (!priceId) {
    const p = await st.prices.create({
      product: pid, currency: "mxn", unit_amount: cents, recurring: { interval },
      tax_behavior: "exclusive", lookup_key: lookup, transfer_lookup_key: true,
    });
    priceId = p.id;
  }
  const others = await st.prices.list({ product: pid, active: true, limit: 100 });
  for (const o of others.data) if (o.id !== priceId && o.recurring?.interval === interval) await st.prices.update(o.id, { active: false });
  return priceId;
}
