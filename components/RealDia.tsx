"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { n0, pct, sem } from "@/lib/domain";
import Aviso from "./Aviso";

type Row = { id: number; description: string; short: string | null; pesaje: number | null; process: string; progE: number; progG: number; realE: number | null; realG: number | null; inv: number | null };
type Ed = { realE: string; realG: string; inv: string };
const toS = (v: number | null) => (v == null ? "" : String(v));
const toN = (s: string) => (s.trim() === "" ? null : Number(s));

export default function RealDia({ day, onDay }: { day: string; onDay: (d: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Record<number, Ed>>({});
  const [canEdit, setCanEdit] = useState(false);
  const [q, setQ] = useState("");
  const [hide, setHide] = useState(true);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/datos/real?day=${day}`);
    if (!r.ok) return setMsg({ t: "No se pudo cargar el real del día.", bad: true });
    const j = await r.json();
    setRows(j.rows); setCanEdit(j.canEdit);
    setEdit(Object.fromEntries(j.rows.map((x: Row) => [x.id, { realE: toS(x.realE), realG: toS(x.realG), inv: toS(x.inv) }])));
  }, [day]);
  useEffect(() => { load(); }, [load]);

  const calc = useMemo(() => rows.map((r) => {
    const e = edit[r.id] ?? { realE: "", realG: "", inv: "" }, rE = toN(e.realE), rG = toN(e.realG);
    return { ...r, e, rE, rG, cE: rE != null && r.progE > 0 ? rE / r.progE : null, cG: rG != null && r.progG > 0 ? rG / r.progG : null,
      dirty: toN(e.realE) !== r.realE || toN(e.realG) !== r.realG || toN(e.inv) !== r.inv };
  }), [rows, edit]);

  const sum = (f: (r: (typeof calc)[number]) => number) => calc.reduce((a, r) => a + f(r), 0);
  const pE = sum((r) => r.progE), rE = sum((r) => r.rE ?? 0), pG = sum((r) => r.progG), rG = sum((r) => r.rG ?? 0);
  const kgE = sum((r) => (r.rE ?? 0) * (r.pesaje ?? 0)), kgG = sum((r) => (r.rG ?? 0) * (r.pesaje ?? 0));
  const dirty = calc.filter((r) => r.dirty);
  const shown = calc.filter((r) => {
    if (hide && r.progE === 0 && r.progG === 0 && r.rE == null && r.rG == null && r.dirty === false) return false;
    const t = q.trim().toLowerCase();
    return !t || String(r.id).includes(t) || r.description.toLowerCase().includes(t) || (r.short ?? "").toLowerCase().includes(t);
  });

  async function save() {
    for (const r of dirty) for (const v of [r.e.realE, r.e.realG, r.e.inv]) if (v.trim() !== "" && !/^\d+$/.test(v.trim())) return setMsg({ t: `Hay una cantidad no válida en el artículo ${r.id}.`, bad: true });
    setBusy(true); setMsg(null);
    try {
      const body = { day, rows: dirty.map((r) => ({ id: r.id, ...(toN(r.e.realE) !== r.realE ? { realE: toN(r.e.realE) } : {}), ...(toN(r.e.realG) !== r.realG ? { realG: toN(r.e.realG) } : {}), ...(toN(r.e.inv) !== r.inv ? { inv: toN(r.e.inv) } : {}) })) };
      const r = await fetch("/api/datos/real", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ t: j.error ?? "No se pudo guardar.", bad: true });
      setMsg({ t: `Guardado: ${j.saved} valores${j.cleared ? ` y ${j.cleared} borrados` : ""}.` }); await load();
    } finally { setBusy(false); }
  }

  const pill = (r: number | null) => { const s = sem(r); return <span className="text-12 p-2-8 nowrap" style={{ background: s.t, color: s.i }}>{pct(r)}</span>; };
  const setE = (id: number, k: keyof Ed, v: string) => setEdit((p) => ({ ...p, [id]: { ...p[id], [k]: v.replace(/[^\d]/g, "") } }));

  return (
    <>
      <Aviso msg={msg} />
      <div className="flex flex-wrap gap-12 items-end">
        <div className="flex flex-col gap-4"><label htmlFor="r-fecha" className="label">Fecha</label>
          <input id="r-fecha" className="input w-auto" type="date" value={day} onChange={(e) => e.target.value && onDay(e.target.value)} /></div>
        <div className="flex-1 min-w-200 flex flex-col gap-4"><label htmlFor="r-q" className="label">Buscar artículo</label>
          <input id="r-q" className="input" placeholder="Número o descripción" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <label className="flex gap-8 items-center text-14 pb-8 cursor-pointer">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="accent-primary w-16 h-16" />Ocultar sin programa ni real</label>
        {canEdit && <button className="btn btn-primary" disabled={busy || !dirty.length} onClick={save}>Guardar</button>}
      </div>
      <div className="grid cols-fit-190 gap-16">
        {[["Empaque · cumplimiento", pct(pE ? rE / pE : null), `${n0(rE)} de ${n0(pE)} pzs. · ${n0(kgE)} kg`], ["Entregas · cumplimiento", pct(pG ? rG / pG : null), `${n0(rG)} de ${n0(pG)} pzs. · ${n0(kgG)} kg`]].map(([a, b, c]) => (
          <div key={a} className="blueprint p-14">
            <div className="muted text-12 tracking-08em uppercase">{a}</div>
            <div className="font-heading fw-600 text-34 lh-1_1">{b}</div>
            <div className="muted text-12">{c}</div>
          </div>))}
      </div>
      <div className="blueprint p-16 overflow-x-auto">
        <div className="card-title text-19">Real del día contra programa</div>
        <div className="muted text-12 m-2-0-8">Real = total empaque y total entregas CR100. Kilos = piezas × pesaje. Sin semáforo cuando el programa es cero.</div>
        <table className="table min-w-900">
          <thead><tr><th>Artículo</th><th>Descripción</th><th className="text-right">Prog. empaque</th><th className="text-right">Real empaque</th><th className="text-right">%</th>
            <th className="text-right">Prog. entregas</th><th className="text-right">Real entregas</th><th className="text-right">%</th><th className="text-right">Inventario</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={r.dirty ? "row-dirty" : undefined}>
                <td>{r.id}</td><td>{r.description}</td>
                <td className="text-right">{n0(r.progE)}</td>
                <td className="text-right"><input className="input input-cell w-92" inputMode="numeric" disabled={!canEdit} value={r.e.realE} onChange={(ev) => setE(r.id, "realE", ev.target.value)} aria-label={`real empaque ${r.id}`} /></td>
                <td className="text-right">{pill(r.cE)}</td>
                <td className="text-right">{n0(r.progG)}</td>
                <td className="text-right"><input className="input input-cell w-92" inputMode="numeric" disabled={!canEdit} value={r.e.realG} onChange={(ev) => setE(r.id, "realG", ev.target.value)} aria-label={`real entregas ${r.id}`} /></td>
                <td className="text-right">{pill(r.cG)}</td>
                <td className="text-right"><input className="input input-cell w-92" inputMode="numeric" disabled={!canEdit} value={r.e.inv} onChange={(ev) => setE(r.id, "inv", ev.target.value)} aria-label={`inventario ${r.id}`} /></td>
              </tr>))}
            {!shown.length && <tr><td colSpan={9} className="muted">Sin artículos para mostrar. Importa el Excel del programa en Prog. empaque.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
