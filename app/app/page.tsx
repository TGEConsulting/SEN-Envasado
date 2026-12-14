import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getSession } from "@/lib/auth";
import { allowedTabs, loadEntitlements } from "@/lib/access";
import { stripeConfigured } from "@/lib/stripe";

export const metadata = { title: "SEN · Tablero" };
export const dynamic = "force-dynamic";

export default async function AppPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const ent = await loadEntitlements();
  return (
    <Shell role={s.role} meId={s.uid} superadmin={s.superadmin} planName={ent.plan?.name ?? null}
      allowed={allowedTabs(s, ent.enabled).filter((t) => t !== "pago" || stripeConfigured() || s.superadmin)} canImport={s.superadmin || ent.enabled.includes("importacion")} />
  );
}
