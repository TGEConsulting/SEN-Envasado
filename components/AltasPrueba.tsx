"use client";

// Altas de prueba (solo superadmin): días de prueba, lista con filtros, exportar CSV, extender y marcar contratada.
import { useCallback, useEffect, useState } from "react";
import s from "./prueba.module.css";

type Row = {
  id: number; createdAt: string; name: string; company: string; email: string; phone: string; verifiedAt: string | null;
  trialStart: string | null; trialEnd: string | null; trialDays: number | null; contractedAt: string | null; planCode: string | null;
  estado: "pendiente" | "en_prueba" | "vencida" | "contratada";
};
type Data =
  | { configured: false; message: string }
  | { configured: true; trialDays: number; plans: { code: string; name: string }[]; counts: Record<string, number>; rows: Row[] };

const ESTADO: Record<Row["estado"], [string, string]> = {
  pendiente: ["Sin verificar", s.warn], en_prueba: ["En prueba", s.info], vencida: ["Prueba vencida", s.bad], contratada: ["Contratada", s.ok],
};
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—");

export default function AltasPrueba() {
  const [data, setData] = useState<Data | null>(null);
  const [filtro, setFiltro] = useState({ estado: "", q: "", desde: "", hasta: "" });
  const [days, setDays] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const qs = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();

  const load = useCallback(async () => {
    const r = await fetch(`/api/plataforma/pruebas${qs ? `?${qs}` : ""}`);
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) return setMsg({ t: j?.error ?? "No se pudieron cargar las altas de prueba.", bad: true });
    setData(j);
    if (j.configured) setDays((d) => d || String(j.trialDays));
  }, [qs]);
  useEffect(() => { load(); }, [load]);

  async function put(payload: object, ok: string) {
    setMsg(null); setBusy(true);
    try {
      const r = await fetch("/api/plataforma/pruebas", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ t: j.error ?? "No se pudo guardar.", bad: true });
      setMsg({ t: ok }); await load();
    } finally { setBusy(false); }
  }
  const extender = (r: Row) => {
    const n = window.prompt(`¿Cuántos días más de prueba para ${r.company}?`, "7");
    if (n != null) put({ action: "extender", id: r.id, days: Number(n) }, `Prueba de ${r.company} extendida ${n} días.`);
  };
  const set = (k: keyof typeof filtro) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFiltro({ ...filtro, [k]: e.target.value });

  return (
    <section className={s.section} aria-labelledby="altas-h">
      <h2 id="altas-h" className={s.h2}>Altas de prueba</h2>
      <p className={`${s.muted} ${s.note}`}>
        Personas que se dieron de alta solas en <a href="/prueba" target="_blank">/prueba</a>. Cada cuenta de prueba tiene su propio espacio, separado de esta instalación.
      </p>
      {msg && <div role={msg.bad ? "alert" : "status"} className={`${s.alert} ${msg.bad ? s.bad : s.ok}`}>{msg.t}</div>}
      {!data ? <div className={s.muted}>Cargando…</div> : !data.configured ? <div className={`${s.alert} ${s.warn}`}>{data.message}</div> : (<>
        <form className={s.filters} onSubmit={(e) => { e.preventDefault(); put({ action: "dias", days: Number(days) }, "Días de prueba guardados. Aplican a las altas nuevas."); }}>
          <div className={s.field}>
            <label htmlFor="al-dias" className={s.label}>Días de prueba para altas nuevas</label>
            <input id="al-dias" className={`${s.input} ${s.narrow}`} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <button className={`${s.btn} ${s.primary}`} disabled={busy}>Guardar días</button>
        </form>

        <div className={s.stats}>
          {(Object.keys(ESTADO) as Row["estado"][]).map((k) => (
            <span key={k} className={s.stat}><strong>{data.counts[k] ?? 0}</strong>{ESTADO[k][0]}</span>
          ))}
        </div>

        <div className={s.filters} role="search">
          <div className={s.field}>
            <label htmlFor="al-q" className={s.label}>Buscar</label>
            <input id="al-q" className={s.input} placeholder="Nombre, empresa, correo o teléfono" value={filtro.q} onChange={set("q")} />
          </div>
          <div className={s.field}>
            <label htmlFor="al-estado" className={s.label}>Estado</label>
            <select id="al-estado" className={s.input} value={filtro.estado} onChange={set("estado")}>
              <option value="">Todos</option>
              {(Object.keys(ESTADO) as Row["estado"][]).map((k) => <option key={k} value={k}>{ESTADO[k][0]}</option>)}
            </select>
          </div>
          <div className={s.field}>
            <label htmlFor="al-desde" className={s.label}>Alta desde</label>
            <input id="al-desde" className={s.input} type="date" value={filtro.desde} onChange={set("desde")} />
          </div>
          <div className={s.field}>
            <label htmlFor="al-hasta" className={s.label}>Alta hasta</label>
            <input id="al-hasta" className={s.input} type="date" value={filtro.hasta} onChange={set("hasta")} />
          </div>
          <a className={`${s.btn} ${s.secondary}`} href={`/api/plataforma/pruebas?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(qs)), format: "csv" })}`}>Exportar CSV</a>
        </div>

        {!data.rows.length ? <div className={s.muted}>No hay altas con estos filtros.</div> : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Alta</th><th>Contacto</th><th>Empresa</th><th>Prueba</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{fecha(r.createdAt)}</td>
                    <td><div>{r.name}</div><div className={s.muted}>{r.email}</div><div className={s.muted}>{r.phone}</div></td>
                    <td>{r.company}</td>
                    <td>{r.trialStart ? `${fecha(r.trialStart)} a ${fecha(r.trialEnd)}` : "Sin empezar"}</td>
                    <td>
                      <span className={`${s.chip} ${ESTADO[r.estado][1]}`}>{ESTADO[r.estado][0]}</span>
                      {r.contractedAt && <div className={s.muted}>{data.plans.find((p) => p.code === r.planCode)?.name ?? r.planCode} · {fecha(r.contractedAt)}</div>}
                    </td>
                    <td>
                      {r.verifiedAt && (
                        <div className={s.row}>
                          {r.estado !== "contratada" && <button className={`${s.btn} ${s.secondary}`} disabled={busy} onClick={() => extender(r)}>Extender</button>}
                          <select className={s.input} aria-label={`Paquete contratado por ${r.company}`} disabled={busy} value=""
                            onChange={(e) => e.target.value && window.confirm(`¿Marcar a ${r.company} como contratada con este paquete?`) &&
                              put({ action: "contratar", id: r.id, planCode: e.target.value }, `${r.company} quedó como contratada.`)}>
                            <option value="">{r.contractedAt ? "Cambiar paquete…" : "Marcar contratada…"}</option>
                            {data.plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                          </select>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>)}
    </section>
  );
}
