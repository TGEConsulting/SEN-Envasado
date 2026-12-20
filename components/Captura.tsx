"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { A, type Sem } from "@/lib/domain";
import MultivacHoras from "./MultivacHoras";
import { HOURLY_PRODUCTS, computeHourly, emptyProducts, type HRow } from "@/lib/multivac";
import { CAPTURE_MACHINES, compute, emptyRows, hasDowntime, type Row } from "@/lib/capture";
import { defaultConfig, type BatchMachine, type Config } from "@/lib/config";
import Aviso, { type Msg } from "./Aviso";
import { Save, Send } from "lucide-react";

const today = () => new Date().toISOString().slice(0, 10);
// Solo los colores que dependen del dato (semáforo) van como variables; el resto del estilo está en globals.css.
const pill = (s: Sem | null) => (s ? ({ "--pill-bg": s.t, "--pill-fg": s.i } as React.CSSProperties) : undefined);

export default function Captura({ role }: { role: string }) {
  const [day, setDay] = useState(today());
  const [machine, setMachine] = useState<string>("Tecnovac");
  const [team, setTeam] = useState(1);
  const [leader, setLeader] = useState("");
  const [supervisor, setSupervisor] = useState("");
  const [rows, setRows] = useState<Row[]>(emptyRows());
  const [products, setProducts] = useState(emptyProducts());
  const [product, setProduct] = useState(HOURLY_PRODUCTS[0][0]);
  const [config, setConfig] = useState<Config>(defaultConfig());
  const [signed, setSigned] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [missing, setMissing] = useState<{ leader?: boolean; supervisor?: boolean }>({});
  const [busy, setBusy] = useState(false);

  const isMulti = machine === "Multivac";
  const locked = signed && role !== "Administrador";
  const bcfg = config.batch[(isMulti ? "Tecnovac" : machine) as BatchMachine];
  const r = useMemo(() => compute(machine, rows, { ...bcfg, tolerance: config.tolerance }), [machine, rows, bcfg, config.tolerance]);
  const showPar = hasDowntime(machine);

  const load = useCallback(async () => {
    setMsg(null);
    const res = await fetch(isMulti ? `/api/capture-hourly?day=${day}` : `/api/capture?day=${day}&machine=${encodeURIComponent(machine)}`);
    if (!res.ok) return setMsg({ t: "No se pudo cargar la hoja.", bad: true });
    const j = await res.json();
    setConfig(j.config);
    if (isMulti) setProducts(j.products); else setRows(j.rows); setTeam(j.team); setLeader(j.leader); setSupervisor(j.supervisor); setSigned(j.signed);
  }, [day, machine, isMulti]);
  useEffect(() => { load(); }, [load]);

  const set = (i: number, k: keyof Row) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setRows((rs) => rs.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));

  async function save(sign: boolean) {
    const bad = isMulti ? HOURLY_PRODUCTS.some(([id]) => computeHourly(products[id], config.hourly.starts, config.hourly.goals[id]).hasErrors) : r.hasErrors;
    if (sign && bad) return setMsg({ t: "Corrige los batches en rojo antes de firmar y enviar.", bad: true });
    if (sign && (!leader.trim() || !supervisor.trim())) {
      setMissing({ leader: !leader.trim(), supervisor: !supervisor.trim() });
      document.getElementById(!leader.trim() ? "c-lid" : "c-sup")?.focus();
      return setMsg({ t: "Escribe el nombre del líder y del supervisor para firmar.", bad: true });
    }
    setMissing({});
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(isMulti ? "/api/capture-hourly" : "/api/capture", { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isMulti ? { day, team, leader, supervisor, products, sign } : { day, machine, team, leader, supervisor, rows, sign }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return setMsg({ t: j.error ?? "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.", bad: true });
      setSigned(j.signed);
      const at = new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
      setMsg({ t: sign ? `Hoja de ${machine} firmada y enviada a las ${at}.` : `Borrador de ${machine} guardado a las ${at}.` });
    } catch {
      setMsg({ t: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.", bad: true });
    } finally { setBusy(false); }
  }

  const Num = ({ i, k, w, mode = "decimal" }: { i: number; k: keyof Row; w: number; mode?: "decimal" | "numeric" }) => (
    <input className={`input input-cell w-${w}`} inputMode={mode} value={rows[i][k]} onChange={set(i, k)} disabled={locked} aria-label={`${k} batch ${i + 1}`} />
  );

  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <div className="kicker">{role === "Operador" ? "Captura" : "Empaque"}{signed ? " · hoja firmada" : ""}</div>
          <h1 className="page-title">Registro Envasado</h1>
        </div>
        {(
          <div className="row-8">
            <button className="btn btn-secondary" disabled={busy || locked} onClick={() => save(false)}><Save size={16} aria-hidden="true" />Guardar borrador</button>
            <button className="btn btn-primary nowrap" disabled={busy || locked} onClick={() => save(true)}><Send size={16} aria-hidden="true" />Firmar y enviar</button>
          </div>
        )}
      </div>

      <Aviso msg={msg} />

      <div className="blueprint form-grid">
        <div className="stack-4"><label htmlFor="c-fecha" className="label">Fecha<span className="req" aria-hidden="true">*</span></label>
          <input id="c-fecha" className="input" type="date" required value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></div>
        <div className="stack-4" role="radiogroup" aria-labelledby="c-grp"><span id="c-grp" className="label">Grupo<span className="req" aria-hidden="true">*</span></span>
          <div className="seg self-start">
            {[1, 2].map((g) => <label key={g} className="seg-opt"><input type="radio" name="grp" checked={team === g} onChange={() => setTeam(g)} disabled={locked} />Grupo {g}</label>)}
          </div></div>
        <div className="stack-4"><label htmlFor="c-maq" className="label">Máquina<span className="req" aria-hidden="true">*</span></label>
          <select id="c-maq" className="input" required value={machine} onChange={(e) => setMachine(e.target.value)}>
            {CAPTURE_MACHINES.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="stack-4"><label htmlFor="c-lid" className="label">Nombre del líder<span className="req" aria-hidden="true">*</span></label>
          <input id="c-lid" className="input" value={leader} onChange={(e) => { setLeader(e.target.value); setMissing((m) => ({ ...m, leader: false })); }} disabled={locked}
            aria-required="true" aria-invalid={missing.leader || undefined} aria-describedby={missing.leader ? "c-lid-err" : "c-firma-nota"} />
          {missing.leader && <p id="c-lid-err" className="field-error">Escribe el nombre del líder para firmar.</p>}</div>
        <div className="stack-4"><label htmlFor="c-sup" className="label">Supervisor<span className="req" aria-hidden="true">*</span></label>
          <input id="c-sup" className="input" value={supervisor} onChange={(e) => { setSupervisor(e.target.value); setMissing((m) => ({ ...m, supervisor: false })); }} disabled={locked}
            aria-required="true" aria-invalid={missing.supervisor || undefined} aria-describedby={missing.supervisor ? "c-sup-err" : "c-firma-nota"} />
          {missing.supervisor && <p id="c-sup-err" className="field-error">Escribe el nombre del supervisor para firmar.</p>}</div>
        <p id="c-firma-nota" className="label m-0 form-note"><span className="req" aria-hidden="true">*</span> Obligatorio para firmar y enviar. El borrador se puede guardar sin nombres.</p>
      </div>

      {isMulti ? (
        <MultivacHoras starts={config.hourly.starts} goals={config.hourly.goals[product]} product={product} onProduct={setProduct} rows={products[product]} locked={locked}
          onChange={(i: number, k: keyof HRow, v: string) =>
            setProducts((p) => ({ ...p, [product]: p[product].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }))} />
      ) : (<>
        <div className="kpi-grid">
          {r.kpis.map((k) => (
            <div key={k.label} className="blueprint kpi">
              <div className="muted kpi-label">{k.label}</div>
              <div className="kpi-value">{k.val}</div>
              <div className="muted text-12">{k.sub}</div>
              <div className="kpi-bar" style={{ background: k.bar }} />
            </div>
          ))}
        </div>

        <div className="blueprint pad-16 scroll-x">
          <div className="card-head">
            <div className="card-title card-title-sm">Batches</div>
            <span className="muted text-12">Horas esperadas según Configuración · {machine}. El resto se calcula.</span>
          </div>
          <table className="table table-batches">
            <thead><tr>
              <th>Batch</th><th>Esperada</th><th>Hora real término</th><th className="num">Retraso</th>
              {showPar && <th className="num">Paro por MTO. (min)</th>}
              <th className="num">Kg fundidos</th><th className="num">Peso prom. pieza (kg)</th>
              <th className="num">Pzs empacadas</th><th className="num">Meta de piezas</th><th className="num">Dif. vs meta</th><th className="num">Total kg</th>
              <th className="num">Merma (kg)</th><th className="num">Total + merma</th>
              <th className="num">Rendim.</th><th className="num">Kg desecho</th><th className="num">% desecho</th>
            </tr></thead>
            <tbody>
              {r.calc.map((c) => { const i = c.n - 1; return (
                <tr key={c.n}>
                  <td>{c.n}</td><td>{c.exp}</td>
                  <td><input className="input input-time" type="time" value={rows[i].real} onChange={set(i, "real")} disabled={locked} aria-label={`hora real batch ${c.n}`} /></td>
                  <td className="num"><span className="pill" style={pill(c.retSem)}>{c.retTxt}</span></td>
                  {showPar && <td className="num">{Num({ i, k: "paro", w: 72, mode: "numeric" })}</td>}
                  <td className="num">{Num({ i, k: "kg", w: 72 })}</td>
                  <td className="num">{Num({ i, k: "peso", w: 72 })}</td>
                  <td className="num">{Num({ i, k: "pzs", w: 76, mode: "numeric" })}</td>
                  <td className="num">{c.meta}</td><td className="num">{c.dm}</td>
                  <td className="num">{c.tot}</td>
                  <td className="num">{Num({ i, k: "mer", w: 72 })}</td>
                  <td className="num">{c.tm}</td>
                  <td className="num"><span className="pill" style={pill(c.rendWarn ? A : null)}>{c.rend}</span></td>
                  <td className="num">{c.des}</td><td className="num">{c.pdes}</td>
                </tr>); })}
              <tr className="row-total">
                <td colSpan={4} className="row-total-label">Acumulado</td>
                {showPar && <td className="num">{r.acc.paro}</td>}
                <td></td><td></td><td className="num">{r.acc.pzs}</td><td className="num">{r.acc.meta}</td><td className="num">{r.acc.dm}</td><td className="num">{r.acc.tot}</td>
                <td className="num">{r.acc.mer}</td><td className="num">{r.acc.tm}</td>
                <td className="num">{r.acc.rend}</td><td className="num">{r.acc.des}</td><td className="num">{r.acc.pdes}</td>
              </tr>
            </tbody>
          </table>
          {!bcfg.weightG && <div className="muted text-12 mt-8">Sin peso objetivo configurado para {machine}.</div>}
        </div>

        <div className="stack-8">
          {r.warns.map((w, i) => (
            <div key={i} className="warn" style={{ "--warn-bg": w.s.t, "--warn-fg": w.s.i, "--warn-bd": w.s.c } as React.CSSProperties}>
              <strong>{w.h}</strong> {w.m}
            </div>
          ))}
        </div>

      </>)}

        <div className="sign-grid">
          {[["Responsable operativo", leader], ["Supervisor", supervisor]].map(([t, v]) => (
            <div key={t} className="blueprint sign-box">
              <span className="label">{t}</span>
              <div className="sign-line">{v}</div>
              <span className="label">Nombre y firma</span>
            </div>
          ))}
        </div>
    </>
  );
}
