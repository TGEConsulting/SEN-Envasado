"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PROCESSES, n0 } from "@/lib/domain";
import RealDia from "./RealDia";
import Aviso, { type Msg } from "./Aviso";
import { Save, Upload } from "lucide-react";

type Kind = "empaque" | "entregas";
type View = Kind | "entregado";
type Row = { id: number; description: string; process: string; qty: number };
const today = () => new Date().toISOString().slice(0, 10);
const shortDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("es-MX", { day: "2-digit", month: "short", timeZone: "UTC" });

export default function Datos({ role, canImport = true }: { role: string; canImport?: boolean }) {
  const programs = role !== "Supervisor"; // el supervisor solo captura lo entregado
  const [view, setView] = useState<View>(programs ? "empaque" : "entregado");
  const kind: Kind = view === "entregas" ? "entregas" : "empaque";
  const [day, setDay] = useState(today());
  const [orig, setOrig] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Record<number, { qty: string; process: string }>>({});
  const [days, setDays] = useState<string[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [pf, setPf] = useState("all");
  const [hideZero, setHideZero] = useState(true);
  const [msg, setMsg] = useState<Msg>(null);
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (view === "entregado") return;
    const r = await fetch(`/api/datos?day=${day}&kind=${kind}`);
    if (!r.ok) return setMsg({ t: "No se pudieron cargar los datos.", bad: true });
    const j = await r.json();
    setOrig(j.rows); setDays(j.days); setCanEdit(j.canEdit);
    setEdit(Object.fromEntries(j.rows.map((x: Row) => [x.id, { qty: String(x.qty), process: x.process }])));
    setReason(""); setReasonMissing(false);
  }, [day, kind, view]);
  useEffect(() => { load(); }, [load]);

  const changed = useMemo(() => orig.filter((o) => {
    const e = edit[o.id]; return e && (Number(e.qty || 0) !== o.qty || e.process !== o.process);
  }), [orig, edit]);

  const shown = orig.filter((o) => {
    const e = edit[o.id]; if (!e) return false;
    if (hideZero && Number(e.qty || 0) === 0 && o.qty === 0) return false;
    if (pf !== "all" && e.process !== pf) return false;
    const t = q.trim().toLowerCase();
    return !t || String(o.id).includes(t) || o.description.toLowerCase().includes(t);
  });
  const total = orig.reduce((a, o) => a + (Number(edit[o.id]?.qty) || 0), 0);
  const withProg = orig.filter((o) => Number(edit[o.id]?.qty) > 0).length;

  async function save() {
    setMsg(null);
    if (!reason.trim()) {
      setReasonMissing(true);
      document.getElementById("d-motivo")?.focus();
      return setMsg({ t: "Escribe el motivo del cambio para guardar.", bad: true });
    }
    for (const o of changed) { const v = Number(edit[o.id].qty); if (!Number.isInteger(v) || v < 0) return setMsg({ t: `Cantidad no válida en el artículo ${o.id}.`, bad: true }); }
    setBusy(true);
    try {
      const r = await fetch("/api/datos", { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, kind, reason, rows: changed.map((o) => ({ id: o.id, qty: Number(edit[o.id].qty), process: edit[o.id].process })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ t: j.error ?? "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.", bad: true });
      await load();
      setMsg({ t: `Guardado el programa del ${shortDay(day)}: ${j.changes} cambios de cantidad y ${j.processes} de proceso.` });
    } catch {
      setMsg({ t: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.", bad: true });
    } finally { setBusy(false); }
  }

  async function importFile(f: File) {
    setMsg(null); setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch("/api/datos/import", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ t: [j.error ?? "No se pudo importar.", ...(j.problems ?? [])].join(" "), bad: true });
      await load();
      setMsg({ t: `Importados ${j.days.length} días: ${j.programChanges} cambios de programa, ${j.realChanges} de real y ${j.invChanges} de inventario${j.newArticles.length ? `; artículos nuevos: ${j.newArticles.join(", ")}` : ""}.` });
    } catch {
      setMsg({ t: "No se pudo importar el archivo. Revisa tu conexión e inténtalo de nuevo.", bad: true });
    } finally { setBusy(false); }
  }

  const setE = (id: number, k: "qty" | "process", v: string) => setEdit((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));
  const title = view === "entregado" ? "Real del día" : kind === "empaque" ? "Programa de empaque" : "Programa de entregas";

  return (
    <>
      <div className="page-head">
        <div><div className="kicker">Entradas de datos</div><h1 className="page-title">{title}</h1></div>
        <div className="seg" role="radiogroup" aria-label="Vista de datos">
          {([["empaque", "Prog. empaque"], ["entregas", "Prog. entregas"], ["entregado", "Real del día"]] as [View, string][])
            .filter(([k]) => programs || k === "entregado")
            .map(([k, t]) => (
              <label key={k} className="seg-opt"><input type="radio" name="dt" checked={view === k} onChange={() => setView(k)} />{t}</label>
            ))}
        </div>
      </div>

      {view === "entregado" ? <RealDia day={day} onDay={setDay} /> : <>
      <Aviso msg={msg} />

      <div className="filters">
        <div className="stack-4"><label htmlFor="d-fecha" className="label">Fecha del programa<span className="req" aria-hidden="true">*</span></label>
          <input id="d-fecha" className="input w-auto" type="date" required value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></div>
        {changed.length > 0 && (
          <div className="stack-4 grow-220">
            <label htmlFor="d-motivo" className="label">Motivo del cambio<span className="req" aria-hidden="true">*</span> · {changed.length} sin guardar</label>
            <input id="d-motivo" className="input" placeholder="Ej. cambio de prioridad por pedido urgente" value={reason}
              onChange={(e) => { setReason(e.target.value); setReasonMissing(false); }}
              required aria-invalid={reasonMissing || undefined} aria-describedby={reasonMissing ? "d-motivo-err" : undefined} />
            {reasonMissing && <p id="d-motivo-err" className="field-error">Escribe el motivo del cambio para guardar.</p>}
          </div>
        )}
        <div className="stack-4 grow-200"><label htmlFor="d-q" className="label">Buscar artículo</label>
          <input id="d-q" className="input" placeholder="Número o descripción" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="stack-4"><label htmlFor="d-pf" className="label">Proceso</label>
          <select id="d-pf" className="input w-auto" value={pf} onChange={(e) => setPf(e.target.value)}>
            <option value="all">Todos</option>{PROCESSES.map((p) => <option key={p}>{p}</option>)}</select></div>
        <label className="check">
          <input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} />Ocultar sin cantidad</label>
        {canEdit && <>
          {canImport && <label className="btn btn-secondary btn-file" aria-busy={busy || undefined}><Upload size={16} aria-hidden="true" />Importar Excel
            <input type="file" accept=".xlsx" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importFile(f); }} /></label>}
          <button className="btn btn-primary" disabled={busy || !changed.length} onClick={save}><Save size={16} aria-hidden="true" />Guardar cambios</button>
        </>}
      </div>

      {days.length > 0 && (
        <div className="muted day-pills" role="group" aria-label="Días con programa">
          Días con programa:
          {days.map((d) => (
            <button key={d} className="day-pill" onClick={() => setDay(d)} aria-pressed={d === day}>{shortDay(d)}</button>
          ))}
        </div>
      )}

      <div className="kpi-grid kpi-grid-180">
        {[["Total programado", n0(total) + " pzs."], ["Artículos con programa", String(withProg)], ["Cambios sin guardar", String(changed.length)]].map(([a, b]) => (
          <div key={a} className="blueprint kpi">
            <div className="muted kpi-label">{a}</div>
            <div className="kpi-value kpi-value-34">{b}</div>
          </div>
        ))}
      </div>

      <div className="blueprint pad-16 scroll-x">
        <div className="card-title card-title-sm">{title} · {shortDay(day)}</div>
        <table className="table table-prog">
          <thead><tr><th>Número de artículo</th><th>Descripción del artículo</th><th>Proceso</th><th className="num">Cantidad</th></tr></thead>
          <tbody>
            {shown.map((o) => {
              const e = edit[o.id], dirty = Number(e.qty || 0) !== o.qty || e.process !== o.process;
              return (
                <tr key={o.id} className={dirty ? "row-dirty" : undefined}>
                  <td>{o.id}</td>
                  <td>{o.description}{dirty && <span className="was">Antes: {n0(o.qty)}{e.process !== o.process ? ` · ${o.process}` : ""}</span>}</td>
                  <td><select className="input input-sm" value={e.process} disabled={!canEdit}
                    onChange={(ev) => setE(o.id, "process", ev.target.value)} aria-label={`proceso ${o.id}`}>{PROCESSES.map((p) => <option key={p}>{p}</option>)}</select></td>
                  <td className="num"><input className="input input-qty" inputMode="numeric"
                    value={e.qty} disabled={!canEdit} onChange={(ev) => setE(o.id, "qty", ev.target.value.replace(/[^\d]/g, ""))} aria-label={`cantidad ${o.id}`} /></td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={4} className="muted">{orig.length ? "Sin artículos con esos filtros." : "Aún no hay artículos cargados. Importa el Excel del programa."}</td></tr>}
          </tbody>
        </table>
      </div>
      </>}
    </>
  );
}
