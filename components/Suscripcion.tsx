"use client";

// Suscripción de la instalación: contratar un paquete con Stripe o administrar el pago (Administrador).
import { useCallback, useEffect, useState } from "react";
import { periodLabel, type Period, type PlanView } from "@/lib/plan-format";
import { MODULES } from "@/lib/modules";

type Billing = { customerId: string | null; subscriptionId: string | null; planCode: string | null; status: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean };
type Data = { ready: boolean; stripe: boolean; plans: PlanView[]; billing: Billing | null; current: string | null };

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
        <div style={{ fontSize: 12, marginBottom: 6, fontWeight: 600, color: "var(--tge-color-primary)" }}>Administración</div>
        <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.05, color: "var(--tge-color-primary)" }}>Suscripción</h1>
      </div>
      {msg && <div role="status" style={{ padding: 12, fontSize: 14, borderRadius: 10, background: msg.bad ? "var(--tge-color-danger-soft)" : "var(--tge-color-success-soft)", color: msg.bad ? "var(--tge-color-danger)" : "var(--tge-color-success)" }}>{msg.t}</div>}
      {!data ? <div className="muted">Cargando…</div> : !data.ready || !data.stripe ? (
        <div className="blueprint" style={{ padding: 20 }}>El pago en línea aún no está disponible. Para contratar o cambiar de paquete, contacta a TGE Consulting.</div>
      ) : (
        <>
          {b?.subscriptionId && st && (
            <section className="blueprint" style={{ padding: 18, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ fontWeight: 700, fontSize: 18, color: "var(--tge-color-primary)" }}>
                  Paquete {data.plans.find((p) => p.code === b.planCode)?.name ?? b.planCode ?? "—"}
                  <span className="chip" style={{ marginLeft: 10, background: st[1] ? "var(--tge-color-success-soft)" : "var(--tge-color-danger-soft)", color: st[1] ? "var(--tge-color-success)" : "var(--tge-color-danger)" }}>{st[0]}</span>
                </div>
                {b.periodEnd && <div className="muted" style={{ fontSize: 14 }}>{b.cancelAtPeriodEnd ? "Termina el " : "Siguiente cobro: "}{fecha(b.periodEnd)}</div>}
              </div>
              <button className="btn btn-secondary" disabled={busy} onClick={() => go("/api/billing/portal")}>Administrar pago</button>
            </section>
          )}
          {!live && (
            <div className="seg" style={{ alignSelf: "flex-start" }} role="radiogroup" aria-label="Forma de pago">
              {([["mensual", "Pago mensual"], ["anual", "Pago anual"]] as [Period, string][]).map(([k, t]) => (
                <label key={k} className="seg-opt"><input type="radio" name="periodo" checked={period === k} onChange={() => setPeriod(k)} />{t}</label>
              ))}
            </div>
          )}
          {!live && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 16 }}>
              {data.plans.map((p) => (
                <article key={p.code} className="blueprint" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: 24, color: "var(--tge-color-primary)" }}>{p.name}</h2>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{periodLabel(p, period) ?? "Precio por definir"}</div>
                  {p.description && <p className="muted" style={{ margin: 0, fontSize: 14 }}>{p.description}</p>}
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
                    {MODULES.filter((m) => p.modules.includes(m.id)).map((m) => <li key={m.id}>{m.label}</li>)}
                  </ul>
                  <div style={{ marginTop: "auto" }}>
                    {periodLabel(p, period) == null
                      ? <span className="muted" style={{ fontSize: 14 }}>Precio por definir: pide una cotización a TGE Consulting.</span>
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
