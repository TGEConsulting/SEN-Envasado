"use client";

// Panel de plataforma (solo superadmin): precios por paquete, módulos por paquete, paquete contratado y ajustes por módulo.
// La API /api/plataforma rechaza a cualquier otra sesión; esta pantalla solo se muestra al superadmin.
import { useCallback, useEffect, useState } from "react";
import { priceLabel, type PlanView } from "@/lib/plan-format";
import AltasPrueba from "./AltasPrueba";
import Aviso from "./Aviso";
import { Cargando, ErrorCarga } from "./Estados";

type Mod = { id: string; label: string; desc: string };
type Data =
  | { configured: false; message: string }
  | { configured: true; modules: Mod[]; core: string[]; plans: PlanView[]; current: string | null; overrides: Record<string, boolean>; enabled: string[];
      billing: { customerId: string | null; subscriptionId: string | null; planCode: string | null; status: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
      stripe: boolean };
type Draft = Omit<PlanView, "priceMonth" | "priceYear"> & { priceMonth: string; priceYear: string; isNew?: boolean };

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
      <div className="text-12 mb-6 fw-600 c-primary">Plataforma · solo superadmin</div>
      <h1 className="m-0 text-44 lh-1_05 c-primary">Paquetes, precios y módulos</h1>
      <p className="muted m-6-0-0">
        Lo que se apaga aquí también se bloquea en el servidor. Página pública de precios: <a href="/planes" target="_blank">/planes</a>.
      </p>
    </div>
  );
  const status = <Aviso msg={msg} />;

  if (!data) return <>{head}{msg?.bad ? <ErrorCarga mensaje={msg.t} onReintentar={() => { setMsg(null); load(); }} /> : <Cargando etiqueta="Cargando el panel" />}</>;
  if (!data.configured) return <>{head}{status}<div className="blueprint p-20">{data.message}</div></>;

  const { modules, core, overrides, enabled } = data;
  const setD = (i: number, patch: Partial<Draft>) => setDrafts((d) => d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const toggleMod = (i: number, m: string) => setD(i, { modules: drafts[i].modules.includes(m) ? drafts[i].modules.filter((x) => x !== m) : [...drafts[i].modules, m] });
  const addPlan = () => setDrafts((d) => [...d, { code: "", name: "", description: null, priceMonth: "", priceYear: "", priceNote: "más IVA",
    sortOrder: d.length + 1, active: true, modules: [...core], isNew: true }]);

  return (
    <>
      {head}
      {status}

      <section className="blueprint p-18 flex flex-wrap gap-12 items-end">
        <div className="flex-1-1-260 flex flex-col gap-4">
          <label htmlFor="pl-cur" className="label-strong">Paquete contratado en esta instalación</label>
          <select id="pl-cur" className="input" value={current} onChange={(e) => setCurrent(e.target.value)}>
            <option value="">Sin paquete asignado (todo encendido)</option>
            {data.plans.map((p) => <option key={p.code} value={p.code}>{p.name}{p.active ? "" : " (inactivo)"}</option>)}
          </select>
        </div>
        <button className="btn btn-primary" disabled={busy || current === (data.current ?? "")}
          onClick={() => put({ action: "subscription", planCode: current || null }, "Paquete de la instalación actualizado.")}>Guardar paquete</button>
      </section>

      <section className="blueprint p-18 flex flex-col gap-6">
        <div className="label-strong">Cobro con Stripe</div>
        {!data.stripe ? <div className="muted">Sin configurar: faltan las llaves de Stripe en las variables de entorno.</div>
          : !data.billing?.subscriptionId ? <div className="muted">Configurado. Esta instalación aún no tiene una suscripción pagada.</div>
          : <div>
              Suscripción <b>{data.billing.status}</b> · paquete {data.plans.find((p) => p.code === data.billing?.planCode)?.name ?? data.billing.planCode ?? "—"}
              {data.billing.periodEnd && <> · {data.billing.cancelAtPeriodEnd ? "termina" : "siguiente cobro"} {new Date(data.billing.periodEnd).toLocaleDateString("es-MX")}</>}
              {data.billing.status && !["active", "trialing"].includes(data.billing.status) &&
                <div className="c-danger text-14 mt-4">El pago no está al corriente. Los módulos no se apagan solos: decide aquí si cambias el paquete.</div>}
            </div>}
        <div className="muted text-13">El cobro usa el precio vigente de cada paquete. Cambiar un precio no modifica suscripciones ya pagadas.</div>
      </section>

      <h2 className="text-26 c-primary m-8-0-0">Paquetes y precios</h2>
      <p className="muted m-0">Deja un precio vacío para que ese periodo diga «Precio por definir». El cliente elige pagar al mes o al año.</p>
      {drafts.map((p, i) => (
        <section key={p.isNew ? `new-${i}` : p.code} className="blueprint p-18 flex flex-col gap-12">
          <div className="flex flex-wrap gap-12 items-end">
            {p.isNew && <Field id={`c${i}`} label="Clave (minúsculas)" w="1 1 140px"><input id={`c${i}`} className="input" value={p.code} onChange={(e) => setD(i, { code: e.target.value })} placeholder="p. ej. corporativo" /></Field>}
            <Field id={`n${i}`} label="Nombre" w="1 1 160px"><input id={`n${i}`} className="input" value={p.name} onChange={(e) => setD(i, { name: e.target.value })} /></Field>
            <Field id={`pm${i}`} label="Precio mensual (MXN)" w="1 1 140px"><input id={`pm${i}`} className="input" inputMode="decimal" placeholder="Por definir" value={p.priceMonth} onChange={(e) => setD(i, { priceMonth: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            <Field id={`py${i}`} label="Precio anual (MXN)" w="1 1 140px"><input id={`py${i}`} className="input" inputMode="decimal" placeholder="Por definir" value={p.priceYear} onChange={(e) => setD(i, { priceYear: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            <Field id={`t${i}`} label="Nota del precio" w="1 1 140px"><input id={`t${i}`} className="input" value={p.priceNote ?? ""} onChange={(e) => setD(i, { priceNote: e.target.value })} placeholder="más IVA" /></Field>
            <Field id={`o${i}`} label="Orden" w="0 1 80px"><input id={`o${i}`} className="input" type="number" value={p.sortOrder} onChange={(e) => setD(i, { sortOrder: Number(e.target.value) })} /></Field>
          </div>
          <Field id={`d${i}`} label="Descripción" w="1 1 100%"><input id={`d${i}`} className="input" value={p.description ?? ""} onChange={(e) => setD(i, { description: e.target.value })} /></Field>
          <fieldset className="border-0 p-0 m-0">
            <legend className="label-strong">Módulos incluidos</legend>
            <div className="grid cols-fill-220 gap-4-16 mt-6">
              {modules.map((m) => (
                <label key={m.id} title={m.desc} className={core.includes(m.id) ? "flex gap-8 items-center text-14" : "flex gap-8 items-center text-14 cursor-pointer"}>
                  <input type="checkbox" checked={core.includes(m.id) || p.modules.includes(m.id)} disabled={core.includes(m.id)}
                    onChange={() => toggleMod(i, m.id)} className="accent-primary w-16 h-16" />
                  {m.label}{core.includes(m.id) ? " (siempre)" : ""}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-12 items-center justify-between">
            <label className="flex gap-8 items-center text-14">
              <input type="checkbox" checked={p.active} onChange={(e) => setD(i, { active: e.target.checked })} className="accent-primary w-16 h-16" />
              Visible en la página de precios</label>
            <span className="muted text-14">Se mostrará: <b>{priceLabel(fromDraft(p))}</b></span>
            <button className="btn btn-primary" disabled={busy}
              onClick={() => put({ action: "plan", plan: fromDraft(p) }, `Paquete ${p.name || p.code} guardado.`)}>
              Guardar paquete</button>
          </div>
        </section>
      ))}
      <div><button className="btn btn-secondary" onClick={addPlan} disabled={busy}>Agregar paquete</button></div>

      <h2 className="text-26 c-primary m-8-0-0">Módulos en esta instalación</h2>
      <p className="muted m-0">Por defecto cada módulo sigue al paquete contratado. Aquí puedes encenderlo o apagarlo solo para esta instalación.</p>
      <div className="blueprint p-16 overflow-x-auto">
        <table className="table min-w-560">
          <thead><tr><th>Módulo</th><th>Ajuste</th><th>Estado actual</th></tr></thead>
          <tbody>
            {modules.map((m) => {
              const mode = m.id in overrides ? (overrides[m.id] ? "on" : "off") : "plan";
              const on = enabled.includes(m.id);
              return (
                <tr key={m.id}>
                  <td><div className="fw-600">{m.label}</div><div className="muted text-13">{m.desc}</div></td>
                  <td>
                    {core.includes(m.id) ? <span className="muted">Siempre encendido</span> : (
                      <select className="input w-auto" aria-label={`Ajuste de ${m.label}`} value={mode} disabled={busy}
                        onChange={(e) => put({ action: "override", module: m.id, mode: e.target.value }, `Módulo ${m.label} actualizado.`)}>
                        <option value="plan">Según paquete</option><option value="on">Encendido</option><option value="off">Apagado</option>
                      </select>
                    )}
                  </td>
                  <td><span className={on ? "chip chip-success" : "chip chip-danger"}>{on ? "Encendido" : "Apagado"}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <AltasPrueba />
    </>
  );
}

function Field({ id, label, w, children }: { id: string; label: string; w: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-4" style={{ flex: w }}><label htmlFor={id} className="label-strong">{label}</label>{children}</div>;
}
