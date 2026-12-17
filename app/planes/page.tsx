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
    <div className="min-h-100vh p-16-16-48">
      <div className="blueprint max-w-1280 m-0-auto overflow-hidden rounded-18">
        <div className="stripe" />
        <header className="flex flex-wrap items-center justify-between gap-12 p-28">
          <Link href="/" className="shell-name-sen no-underline">SEN</Link>
          <Link className="btn btn-primary" href="/login">Ingresar</Link>
        </header>
        <section className="p-0-28-28 flex flex-col gap-16">
          <div>
            <div className="kicker">Sistema de Envasado</div>
            <h1 className="m-0 text-44 lh-1_05 c-primary">Paquetes y precios</h1>
          </div>
          {!plans?.length ? (
            <p className="muted m-0">Los paquetes se publicarán pronto. Para una cotización, contacta a TGE Consulting.</p>
          ) : (
            <div className="grid cols-fit-280 gap-16">
              {plans.map((p) => (
                <article key={p.code} className="border-2-text-subtle rounded-16 p-20 flex flex-col gap-10">
                  <h2 className="m-0 text-26 c-primary">{p.name}</h2>
                  <div className="font-heading fw-700 text-22">{priceLabel(p)}</div>
                  {p.description && <p className="m-0 c-text">{p.description}</p>}
                  <ul className="m-0 pl-18 text-15">
                    {MODULES.filter((m) => p.modules.includes(m.id)).map((m) => <li key={m.id}>{m.label}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          )}
          <p className="muted m-0 text-14">
            Precios en pesos mexicanos. Para contratar o cotizar, contacta a{" "}
            <a href="https://tgeconsulting.mx/" target="_blank" rel="noopener">TGE Consulting</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
