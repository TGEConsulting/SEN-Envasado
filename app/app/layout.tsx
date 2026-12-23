import { Suspense } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getSession } from "@/lib/auth";
import { allowedTabs, loadEntitlements } from "@/lib/access";
import { stripeConfigured } from "@/lib/stripe";
import { demoConfigured, isDemo } from "@/lib/demo";

export const metadata = { title: "SEN · Tablero" };
export const dynamic = "force-dynamic";

// El layout se queda montado al cambiar de sección: Shell conserva los días cargados y solo cambia la dirección.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const ent = await loadEntitlements();
  return (
    <Suspense>
      <Shell role={s.role} meId={s.uid} superadmin={s.superadmin} planName={ent.plan?.name ?? null}
        allowed={allowedTabs(s, ent.enabled).filter((t) => t !== "pago" || stripeConfigured() || s.superadmin)} canImport={s.superadmin || ent.enabled.includes("importacion")}
        demo={isDemo() ? "prueba" : s.superadmin && demoConfigured() ? "lanzar" : null}>
        {children}
      </Shell>
    </Suspense>
  );
}
