// Página pública de paquetes y precios por escrito. Los montos los edita el superadmin en Plataforma.
import Link from "next/link";
import { loadPlans } from "@/lib/plans";
import { priceLabel } from "@/lib/plan-format";
import { MODULES } from "@/lib/modules";

export const metadata = { title: "SEN · Paquetes y precios" };
export const dynamic = "force-dynamic";

export default async function PlanesPage() {
  const plans = await loadPlans(undefined, true).catch(() => null);
  return (
    <div style={{ minHeight: "100vh", padding: "16px 16px 48px" }}>
      <div className="blueprint" style={{ maxWidth: 1280, margin: "0 auto", overflow: "hidden", borderRadius: 18 }}>
        <div className="stripe" />
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 28 }}>
          <Link href="/" style={{ fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: 30, color: "var(--tge-color-primary)", textDecoration: "none" }}>SEN</Link>
          <Link className="btn btn-primary" href="/login">Ingresar</Link>
        </header>
        <section style={{ padding: "0 28px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div className="kicker">Sistema de Envasado</div>
            <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.05, color: "var(--tge-color-primary)" }}>Paquetes y precios</h1>
          </div>
          {!plans?.length ? (
            <p className="muted" style={{ margin: 0 }}>Los paquetes se publicarán pronto. Para una cotización, contacta a TGE Consulting.</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))", gap: 16 }}>
              {plans.map((p) => (
                <article key={p.code} style={{ border: "2px solid var(--tge-color-text-subtle)", borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: 26, color: "var(--tge-color-primary)" }}>{p.name}</h2>
                  <div style={{ fontFamily: "var(--font-heading)", fontWeight: 700, fontSize: 22 }}>{priceLabel(p)}</div>
                  {p.description && <p style={{ margin: 0, color: "var(--color-neutral-800)" }}>{p.description}</p>}
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15 }}>
                    {MODULES.filter((m) => p.modules.includes(m.id)).map((m) => <li key={m.id}>{m.label}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          )}
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Precios en pesos mexicanos. Para contratar o cotizar, contacta a{" "}
            <a href="https://tgeconsulting.mx/" target="_blank" rel="noopener">TGE Consulting</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
