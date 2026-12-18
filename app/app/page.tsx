import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import PruebaVencida from "@/components/PruebaVencida";
import { getSession } from "@/lib/auth";
import { allowedTabs, loadEntitlements } from "@/lib/access";
import { stripeConfigured } from "@/lib/stripe";

export const metadata = { title: "SEN · Tablero" };
export const dynamic = "force-dynamic";

export default async function AppPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const ent = await loadEntitlements();
  // Suscripción se muestra si hay cobro en línea; en una cuenta de prueba siempre, para ver cómo contratar.
  const allowed = allowedTabs(s, ent.enabled).filter((t) => t !== "pago" || stripeConfigured() || s.superadmin || !!s.tenant);
  if (ent.trialEnded && !allowed.length) return <PruebaVencida />;
  return (
    <Shell role={s.role} meId={s.uid} superadmin={s.superadmin} planName={ent.plan?.name ?? null}
      allowed={allowed} canImport={s.superadmin || ent.enabled.includes("importacion")} />
  );
}
