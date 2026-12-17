"use client";

// Panel de plataforma (solo superadmin): precios por paquete, módulos por paquete, paquete contratado y ajustes por módulo.
// La API /api/plataforma rechaza a cualquier otra sesión; esta pantalla solo se muestra al superadmin.
import { useCallback, useEffect, useState } from "react";
import { priceLabel, type PlanView } from "@/lib/plan-format";

type Mod = { id: string; label: string; desc: string };
type Data =
  | { configured: false; message: string }
  | { configured: true; modules: Mod[]; core: string[]; plans: PlanView[]; current: string | null; overrides: Record<string, boolean>; enabled: string[];
      billing: { customerId: string | null; subscriptionId: string | null; planCode: string | null; status: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
      stripe: boolean };
type Draft = Omit<PlanView, "priceMonth" | "priceYear"> & { priceMonth: string; priceYear: string; isNew?: boolean };

const lab: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: "var(--tge-color-primary)" };
const toDraft = (p: PlanView): Draft => ({ ...p, priceMonth: p.priceMonth == null ? "" : String(p.priceMonth), priceYear: p.priceYear == null ? "" : String(p.priceYear) });
const num = (v: string) => (v.trim() === "" ? null : Number(v));
const fromDraft = (p: Draft) => ({ ...p, priceMonth: num(p.priceMonth), priceYear: num(p.priceYear) });

export default function Plataforma() {
  const [data, setData] = useState<Data | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [current, setCurrent] = useState<string>("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/plataforma");
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) return setMsg({ t: j?.error ?? "No se pudo cargar el panel.", bad: true });
    setData(j);
    if (j.configured) { setDrafts(j.plans.map(toDraft)); setCurrent(j.current ?? ""); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function put(payload: object, ok: string) {
    setMsg(null); setBusy(true);
    try {
      const r = await fetch("/api/plataforma", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ t: j.error ?? "No se pudo guardar.", bad: true });
      setMsg({ t: ok }); await load();
    } finally { setBusy(false); }
  }

  const head = (
    <div>
      <div style={{ fontSize: 12, marginBottom: 6, fontWeight: 600, color: "var(--tge-color-primary)" }}>Plataforma · solo superadmin</div>
      <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.05, color: "var(--tge-color-primary)" }}>Paquetes, precios y módulos</h1>
      <p className="muted" style={{ margin: "6px 0 0" }}>
        Lo que se apaga aquí también se bloquea en el servidor. Página pública de precios: <a href="/planes" target="_blank">/planes</a>.
      </p>
    </div>
  );
  const status = msg && <div role="status" style={{ padding: 12, fontSize: 14, borderRadius: 10, background: msg.bad ? "var(--tge-color-danger-soft)" : "var(--tge-color-success-soft)", color: msg.bad ? "var(--tge-color-danger)" : "var(--tge-color-success)" }}>{msg.t}</div>;

  if (!data) return <>{head}{status ?? <div className="muted">Cargando…</div>}</>;
  if (!data.configured) return <>{head}{status}<div className="blueprint" style={{ padding: 20 }}>{data.message}</div></>;

  const { modules, core, overrides, enabled } = data;
  const setD = (i: number, patch: Partial<Draft>) => setDrafts((d) => d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const toggleMod = (i: number, m: string) => setD(i, { modules: drafts[i].modules.includes(m) ? drafts[i].modules.filter((x) => x !== m) : [...drafts[i].modules, m] });
  const addPlan = () => setDrafts((d) => [...d, { code: "", name: "", description: null, priceMonth: "", priceYear: "", priceNote: "más IVA",
    sortOrder: d.length + 1, active: true, modules: [...core], isNew: true }]);

  return (
    <>
      {head}
      {status}

      <section className="blueprint" style={{ padding: 18, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 4 }}>
          <label htmlFor="pl-cur" style={lab}>Paquete contratado en esta instalación</label>
          <select id="pl-cur" className="input" value={current} onChange={(e) => setCurrent(e.target.value)}>
            <option value="">Sin paquete asignado (todo encendido)</option>
            {data.plans.map((p) => <option key={p.code} value={p.code}>{p.name}{p.active ? "" : " (inactivo)"}</option>)}
          </select>
        </div>
        <button className="btn btn-primary" disabled={busy || current === (data.current ?? "")}
          onClick={() => put({ action: "subscription", planCode: current || null }, "Paquete de la instalación actualizado.")}>Guardar paquete</button>
      </section>

      <section className="blueprint" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={lab}>Cobro con Stripe</div>
        {!data.stripe ? <div className="muted">Sin configurar: faltan las llaves de Stripe en las variables de entorno.</div>
          : !data.billing?.subscriptionId ? <div className="muted">Configurado. Esta instalación aún no tiene una suscripción pagada.</div>
          : <div>
              Suscripción <b>{data.billing.status}</b> · paquete {data.plans.find((p) => p.code === data.billing?.planCode)?.name ?? data.billing.planCode ?? "—"}
              {data.billing.periodEnd && <> · {data.billing.cancelAtPeriodEnd ? "termina" : "siguiente cobro"} {new Date(data.billing.periodEnd).toLocaleDateString("es-MX")}</>}
              {data.billing.status && !["active", "trialing"].includes(data.billing.status) &&
                <div style={{ color: "var(--tge-color-danger)", fontSize: 14, marginTop: 4 }}>El pago no está al corriente. Los módulos no se apagan solos: decide aquí si cambias el paquete.</div>}
            </div>}
        <div className="muted" style={{ fontSize: 13 }}>El cobro usa el precio vigente de cada paquete. Cambiar un precio no modifica suscripciones ya pagadas.</div>
      </section>

      <h2 style={{ fontSize: 26, color: "var(--tge-color-primary)", margin: "8px 0 0" }}>Paquetes y precios</h2>
      <p className="muted" style={{ margin: 0 }}>Deja un precio vacío para que ese periodo diga «Precio por definir». El cliente elige pagar al mes o al año.</p>
      {drafts.map((p, i) => (
        <section key={p.isNew ? `new-${i}` : p.code} className="blueprint" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            {p.isNew && <Field id={`c${i}`} label="Clave (minúsculas)" w="1 1 140px"><input id={`c${i}`} className="input" value={p.code} onChange={(e) => setD(i, { code: e.target.value })} placeholder="p. ej. corporativo" /></Field>}
            <Field id={`n${i}`} label="Nombre" w="1 1 160px"><input id={`n${i}`} className="input" value={p.name} onChange={(e) => setD(i, { name: e.target.value })} /></Field>
            <Field id={`pm${i}`} label="Precio mensual (MXN)" w="1 1 140px"><input id={`pm${i}`} className="input" inputMode="decimal" placeholder="Por definir" value={p.priceMonth} onChange={(e) => setD(i, { priceMonth: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            <Field id={`py${i}`} label="Precio anual (MXN)" w="1 1 140px"><input id={`py${i}`} className="input" inputMode="decimal" placeholder="Por definir" value={p.priceYear} onChange={(e) => setD(i, { priceYear: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            <Field id={`t${i}`} label="Nota del precio" w="1 1 140px"><input id={`t${i}`} className="input" value={p.priceNote ?? ""} onChange={(e) => setD(i, { priceNote: e.target.value })} placeholder="más IVA" /></Field>
            <Field id={`o${i}`} label="Orden" w="0 1 80px"><input id={`o${i}`} className="input" type="number" value={p.sortOrder} onChange={(e) => setD(i, { sortOrder: Number(e.target.value) })} /></Field>
          </div>
          <Field id={`d${i}`} label="Descripción" w="1 1 100%"><input id={`d${i}`} className="input" value={p.description ?? ""} onChange={(e) => setD(i, { description: e.target.value })} /></Field>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={lab}>Módulos incluidos</legend>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: "4px 16px", marginTop: 6 }}>
              {modules.map((m) => (
                <label key={m.id} title={m.desc} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, cursor: core.includes(m.id) ? "default" : "pointer" }}>
                  <input type="checkbox" checked={core.includes(m.id) || p.modules.includes(m.id)} disabled={core.includes(m.id)}
                    onChange={() => toggleMod(i, m.id)} style={{ accentColor: "var(--tge-color-primary)", width: 16, height: 16 }} />
                  {m.label}{core.includes(m.id) ? " (siempre)" : ""}
                </label>
              ))}
            </div>
          </fieldset>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
              <input type="checkbox" checked={p.active} onChange={(e) => setD(i, { active: e.target.checked })} style={{ accentColor: "var(--tge-color-primary)", width: 16, height: 16 }} />
              Visible en la página de precios</label>
            <span className="muted" style={{ fontSize: 14 }}>Se mostrará: <b>{priceLabel(fromDraft(p))}</b></span>
            <button className="btn btn-primary" disabled={busy}
              onClick={() => put({ action: "plan", plan: fromDraft(p) }, `Paquete ${p.name || p.code} guardado.`)}>
              Guardar paquete</button>
          </div>
        </section>
      ))}
      <div><button className="btn btn-secondary" onClick={addPlan} disabled={busy}>Agregar paquete</button></div>

      <h2 style={{ fontSize: 26, color: "var(--tge-color-primary)", margin: "8px 0 0" }}>Módulos en esta instalación</h2>
      <p className="muted" style={{ margin: 0 }}>Por defecto cada módulo sigue al paquete contratado. Aquí puedes encenderlo o apagarlo solo para esta instalación.</p>
      <div className="blueprint" style={{ padding: 16, overflowX: "auto" }}>
        <table className="table" style={{ minWidth: 560 }}>
          <thead><tr><th>Módulo</th><th>Ajuste</th><th>Estado actual</th></tr></thead>
          <tbody>
            {modules.map((m) => {
              const mode = m.id in overrides ? (overrides[m.id] ? "on" : "off") : "plan";
              const on = enabled.includes(m.id);
              return (
                <tr key={m.id}>
                  <td><div style={{ fontWeight: 600 }}>{m.label}</div><div className="muted" style={{ fontSize: 13 }}>{m.desc}</div></td>
                  <td>
                    {core.includes(m.id) ? <span className="muted">Siempre encendido</span> : (
                      <select className="input" aria-label={`Ajuste de ${m.label}`} value={mode} disabled={busy} style={{ width: "auto" }}
                        onChange={(e) => put({ action: "override", module: m.id, mode: e.target.value }, `Módulo ${m.label} actualizado.`)}>
                        <option value="plan">Según paquete</option><option value="on">Encendido</option><option value="off">Apagado</option>
                      </select>
                    )}
                  </td>
                  <td><span className="chip" style={{ background: on ? "var(--tge-color-success-soft)" : "var(--tge-color-danger-soft)", color: on ? "var(--tge-color-success)" : "var(--tge-color-danger)" }}>{on ? "Encendido" : "Apagado"}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Field({ id, label, w, children }: { id: string; label: string; w: string; children: React.ReactNode }) {
  return <div style={{ flex: w, display: "flex", flexDirection: "column", gap: 4 }}><label htmlFor={id} style={lab}>{label}</label>{children}</div>;
}
