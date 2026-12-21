"use client";

// Suscripción de la instalación: contratar un paquete con Stripe o administrar el pago (Administrador).
import { useCallback, useEffect, useState } from "react";
import { periodLabel, type Period, type PlanView } from "@/lib/plan-format";
import { MODULES } from "@/lib/modules";
import pr from "./prueba.module.css";
import Aviso from "./Aviso";
import { Cargando } from "./Estados";

type Billing = { customerId: string | null; subscriptionId: string | null; planCode: string | null; status: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean };
type Trial = { start: string; end: string; daysLeft: number; expired: boolean; contracted: boolean };
type Data = { ready: boolean; stripe: boolean; plans: PlanView[]; billing: Billing | null; current: string | null; trial?: Trial | null; trialEnded?: boolean };

const STATUS: Record<string, [string, boolean]> = {
  active: ["Activa", true], trialing: ["En periodo de prueba", true], past_due: ["Pago vencido", false],
  unpaid: ["Sin pagar", false], canceled: ["Cancelada", false], incomplete: ["Pago pendiente", false],
  incomplete_expired: ["Pago no completado", false], paused: ["En pausa", false],
};
const LIVE = ["active", "trialing", "past_due", "incomplete", "unpaid", "paused"];
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

export default function Suscripcion() {
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState<Period>("mensual");

  const load = useCallback(async () => {
    const r = await fetch("/api/billing");
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) return setMsg({ t: j?.error ?? "No se pudo cargar la suscripción.", bad: true });
    setData(j);
  }, []);
  useEffect(() => {
    load();
    const p = new URLSearchParams(window.location.search).get("pago");
    if (p === "ok") setMsg({ t: "Recibimos tu pago. La suscripción se activa en cuanto Stripe la confirme (puede tardar unos segundos)." });
    if (p === "cancelado") setMsg({ t: "No se hizo ningún cargo." });
  }, [load]);

  async function go(path: string, payload?: object) {
    setMsg(null); setBusy(true);
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload ?? {}) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) return setMsg({ t: j.error ?? "No se pudo abrir el pago.", bad: true });
      window.location.href = j.url;
    } finally { setBusy(false); }
  }

  const b = data?.billing;
  const live = !!(b?.subscriptionId && b.status && LIVE.includes(b.status));
  const st = b?.status ? STATUS[b.status] ?? [b.status, false] : null;

  return (
    <>
      <div>
        <div className="text-12 mb-6 fw-600 c-primary">Administración</div>
        <h1 className="m-0 text-44 lh-1_05 c-primary">Suscripción</h1>
      </div>
      <Aviso msg={msg} />
      {data?.trial && !data.current && (
        <div role="status" className={`${pr.alert} ${data.trial.expired ? pr.warn : pr.info}`}>
          {data.trial.expired
            ? `Tu prueba gratis terminó el ${fecha(data.trial.end)}. Contrata un paquete para seguir usando SEN; tus datos se conservan.`
            : `Estás en tu prueba gratis: te ${data.trial.daysLeft === 1 ? "queda 1 día" : `quedan ${data.trial.daysLeft} días`} (termina el ${fecha(data.trial.end)}). Puedes contratar un paquete cuando quieras.`}
        </div>
      )}
      {!data ? (msg?.bad ? null : <Cargando etiqueta="Cargando la suscripción" filas={2} />) : !data.ready || !data.stripe ? (
        <div className="blueprint p-20">El pago en línea aún no está disponible. Para contratar o cambiar de paquete, contacta a TGE Consulting.</div>
      ) : (
        <>
          {b?.subscriptionId && st && (
            <section className="blueprint p-18 flex flex-wrap gap-16 items-center justify-between">
              <div className="flex flex-col gap-4">
                <div className="fw-700 text-18 c-primary">
                  Paquete {data.plans.find((p) => p.code === b.planCode)?.name ?? b.planCode ?? "—"}
                  <span className={st[1] ? "chip ml-10 chip-success" : "chip ml-10 chip-danger"}>{st[0]}</span>
                </div>
                {b.periodEnd && <div className="muted text-14">{b.cancelAtPeriodEnd ? "Termina el " : "Siguiente cobro: "}{fecha(b.periodEnd)}</div>}
              </div>
              <button className="btn btn-secondary" disabled={busy} onClick={() => go("/api/billing/portal")}>Administrar pago</button>
            </section>
          )}
          {!live && (
            <div className="seg self-start" role="radiogroup" aria-label="Forma de pago">
              {([["mensual", "Pago mensual"], ["anual", "Pago anual"]] as [Period, string][]).map(([k, t]) => (
                <label key={k} className="seg-opt"><input type="radio" name="periodo" checked={period === k} onChange={() => setPeriod(k)} />{t}</label>
              ))}
            </div>
          )}
          {!live && (
            <div className="grid cols-fit-260 gap-16">
              {data.plans.map((p) => (
                <article key={p.code} className="blueprint p-18 flex flex-col gap-8">
                  <h2 className="m-0 text-24 c-primary">{p.name}</h2>
                  <div className="fw-700 text-18">{periodLabel(p, period) ?? "Precio por definir"}</div>
                  {p.description && <p className="muted m-0 text-14">{p.description}</p>}
                  <ul className="m-0 pl-18 text-14">
                    {MODULES.filter((m) => p.modules.includes(m.id)).map((m) => <li key={m.id}>{m.label}</li>)}
                  </ul>
                  <div className="mt-auto">
                    {periodLabel(p, period) == null
                      ? <span className="muted text-14">Precio por definir: pide una cotización a TGE Consulting.</span>
                      : <button className="btn btn-primary" disabled={busy} onClick={() => go("/api/billing/checkout", { planCode: p.code, period })}>Contratar {p.name}</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
