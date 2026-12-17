"use client";

import { useEffect, useState } from "react";
import { PROCESSES, dayLong } from "@/lib/domain";
import type { Detalle as D } from "@/lib/detalle";
import { Cargando, ErrorCarga } from "./Estados";

const chipSt = (s: { t: string; i: string }): React.CSSProperties => ({ fontSize: 12, padding: "2px 8px", background: s.t, color: s.i, whiteSpace: "nowrap" });

export default function Detalle({ tab, day }: { tab: string; day: string }) {
  const [d, setD] = useState<D | null>(null);
  const [product, setProduct] = useState<number | undefined>();
  const [pf, setPf] = useState("all");
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let off = false;
    setD(null);
    (async () => {
      const r = await fetch(`/api/detalle?tab=${tab}&day=${day}` + (product ? `&product=${product}` : ""));
      if (off) return;
      if (!r.ok) return setErr("No se pudo cargar el detalle.");
      setErr(""); setD(await r.json());
    })();
    return () => { off = true; };
  }, [intento, tab, day, product]);
  useEffect(() => { setProduct(undefined); }, [tab]);

  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!d) return <Cargando tarjetas={3} />;

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-8">
        <div><div className="kicker">Jornada {dayLong(d.day)}</div><h1 className="m-0 text-44 lh-1_05">{d.title}</h1></div>
        <div className="muted text-13">{d.sub}</div>
      </div>

      {d.noData && <div className="blueprint p-28" role="status">Sin registro para este indicador el {dayLong(d.day)}.</div>}

      {d.kind === "multivac" && d.multivac && (
        <div className="flex flex-col gap-6">
          <div className="text-13 fw-600 c-primary">Producto</div>
          <div className="grid cols-fit-150 gap-8">
            {d.multivac.products.map((p) => { const on = p.id === d.multivac!.product; return (
              <button key={p.id} onClick={() => setProduct(p.id)} aria-pressed={on}
                className="toggle-solid text-left p-10-14 rounded-12">
                <div className="fw-700 text-16">{p.label}</div><div className="text-12 opacity-0_85">{p.sub}</div></button>); })}
          </div>
        </div>
      )}

      {!d.noData && d.kpis.length > 0 && (
        <div className="grid cols-fit-160 gap-16">
          {d.kpis.map((k) => (
            <div key={k.label} className="blueprint p-14 flex flex-col gap-4 overflow-hidden">
              <div className="muted text-12 tracking-08em uppercase">{k.label}</div>
              <div className="font-heading fw-600 text-42 lh-1_05">{k.val}</div>
              <div className="muted text-12 min-h-15">{k.sub}</div>
              <div className="h-3 m-6-n14-n14" style={{ background: k.bar }} />
            </div>
          ))}
        </div>
      )}

      <div className="grid cols-fit-320 gap-20 items-start">
        <div className="blueprint p-16">
          <div className="mb-12 section-title">{d.sparkTitle}</div>
          <div className="flex items-end gap-10 h-170">
            {d.spark.map((b) => (
              <div key={b.lab} className="flex-1 flex flex-col justify-end items-center gap-4 h-full">
                <span className="text-12" style={{ fontWeight: b.cur ? 700 : 400 }}>{b.txt}</span>
                <div className="w-full" style={{ height: b.h, background: b.c, opacity: b.cur ? 1 : 0.55 }} />
                <span className="muted text-12" style={{ fontWeight: b.cur ? 700 : 400 }}>{b.lab}</span>
              </div>
            ))}
          </div>
        </div>

        {d.kind === "batch" && d.batch && (
          <div className="blueprint p-16">
            <div className="mb-4 section-title">Retraso por batch (min)</div>
            <div className="muted text-12 mb-10">Verde dentro de la tolerancia · amarillo hasta 20 · rojo más de 20</div>
            {d.batch.delays.length === 0 ? <div className="muted text-13 p-12 bg-border">Sin captura de batches. Captura en Empaque › {d.title}.</div> : (
              <div className="flex items-end gap-6 h-170">
                {d.batch.delays.map((b) => (
                  <div key={b.n} className="flex-1 min-w-0 flex flex-col justify-end items-center gap-3 h-full">
                    <span className="text-12">{b.txt}</span><div className="w-full" style={{ height: b.h, background: b.c }} />
                    <span className="muted text-12">{b.n}</span>
                  </div>
                ))}
              </div>)}
          </div>
        )}
      </div>

      {d.kind === "multivac" && d.multivac && (<>
        <div className="grid cols-fit-240 gap-16">
          {d.multivac.sku.map((s) => (
            <div key={s.name} className="blueprint p-14 flex flex-col gap-8">
              <div className="flex justify-between items-center"><strong className="fw-600">{s.name}</strong><span style={chipSt(s.st)}>{s.st.l}</span></div>
              <div className="h-10 bg-pista relative">
                <div className="h-full" style={{ width: `${s.w * 100}%`, background: s.st.c }} />
                <div className="absolute top-n3 bottom-n3 w-1 bg-text" style={{ left: `${s.mark * 100}%` }} />
              </div>
              <div className="flex justify-between text-13"><span className="muted">{s.nums}</span><strong className="fw-600">{s.pct}</strong></div>
            </div>
          ))}
        </div>
        <div className="grid cols-fit-320 gap-20 items-start">
          <div className="blueprint p-16">
            <div className="mb-10 section-title">Rendimiento por hora · {d.multivac.products.find((p) => p.id === d.multivac!.product)?.label}</div>
            {d.multivac.bars.length === 0 ? <div className="muted text-13 p-12 bg-border">Sin captura por hora. Captura en Empaque › Multivac.</div> : (
              <div className="flex items-end gap-6 h-170">
                {d.multivac.bars.map((b) => (
                  <div key={b.n} className="flex-1 min-w-0 flex flex-col justify-end items-center gap-3 h-full">
                    <span className="text-12">{b.txt}</span><div className="w-full" style={{ height: b.h, background: b.c }} /><span className="muted text-12">{b.n}h</span>
                  </div>))}
              </div>)}
          </div>
          <div className="blueprint p-16 overflow-x-auto">
            <table className="table min-w-420 text-13">
              <thead><tr><th>Horario</th><th className="num">Meta</th><th className="num">Empacadas</th><th className="num">Dif.</th><th className="num">Rendim.</th><th className="num">Paro</th></tr></thead>
              <tbody>{d.multivac.rows.map((r) => (
                <tr key={r.lab}><td className="nowrap">{r.lab}</td><td className="num">{r.meta}</td><td className="num">{r.pzs}</td><td className="num">{r.diff}</td>
                  <td className="num"><span className="p-2-6" style={{ background: r.est?.t ?? "transparent", color: r.est?.i ?? "var(--tge-color-text-muted)" }}>{r.rend}</span></td><td className="num">{r.paro}</td></tr>))}</tbody>
            </table>
          </div>
        </div>
      </>)}

      {d.kind === "batch" && d.batch && (<>
        <div className="blueprint p-16 overflow-x-auto">
          <div className="mb-8 section-title">Batches de la jornada</div>
          <table className="table min-w-520">
            <thead><tr><th>Batch</th><th>Hora esperada</th><th>Hora real</th><th className="num">Retraso</th><th className="num">Piezas</th><th className="num">Rendimiento</th><th>Estado</th></tr></thead>
            <tbody>{d.batch.rows.map((r) => (
              <tr key={r.n}><td>{r.n}</td><td>{r.exp}</td><td>{r.real}</td><td className="num">{r.d}</td><td className="num">{r.pz}</td><td className="num">{r.rend}</td><td><span style={chipSt(r.st)}>{r.st.l}</span></td></tr>))}</tbody>
          </table>
        </div>
        <div className="blueprint p-16 overflow-x-auto">
          <div className="mb-8 section-title">Programa de empaque · {d.title}</div>
          <table className="table min-w-420">
            <thead><tr><th>Artículo</th><th>Descripción</th><th className="num">Programado</th></tr></thead>
            <tbody>
              {d.batch.prog.map((p) => <tr key={p.id}><td>{p.id}</td><td>{p.name}</td><td className="num">{p.p}</td></tr>)}
              {d.batch.prog.length > 0 && <tr className="fw-600"><td colSpan={2} className="tracking-08em uppercase text-12 num">Total</td><td className="num">{d.batch.progTotal}</td></tr>}
            </tbody>
          </table>
          {d.batch.prog.length === 0 && <div className="muted text-13 p-12 bg-border">Sin artículos asignados a este proceso. Asigna productos en Datos › Proceso (Planeador).</div>}
          <div className="muted text-12 mt-10">El empacado se captura por batch en Empaque, con la máquina «{d.title}».</div>
        </div>
      </>)}

      {d.kind === "ent" && d.ent && (
        <div className="blueprint p-16 overflow-x-auto">
          <div className="flex justify-between items-center gap-8 flex-wrap mb-8">
            <div className="section-title">Entregas por artículo · todos los procesos</div>
            <select className="input w-auto" value={pf} onChange={(e) => setPf(e.target.value)} aria-label="Filtrar por proceso">
              <option value="all">Todos los procesos</option>{PROCESSES.map((p) => <option key={p}>{p}</option>)}</select>
          </div>
          <table className="table min-w-560">
            <thead><tr><th>SKU</th><th>Producto</th><th>Proceso</th><th className="num">Programado</th><th className="num">Entregado</th><th className="num">Faltante</th><th className="num">%</th><th>Estado</th></tr></thead>
            <tbody>{d.ent.rows.filter((r) => pf === "all" || r.proc === pf).map((r) => (
              <tr key={r.sku}><td>{r.sku}</td><td>{r.name}</td><td>{r.proc}</td><td className="num">{r.p}</td><td className="num">{r.e}</td><td className="num">{r.f}</td>
                <td className="fw-600 num">{r.pct}</td><td><span style={chipSt(r.st)}>{r.st.l}</span></td></tr>))}</tbody>
          </table>
          <div className="muted text-12 mt-10">El programa se carga en Datos; lo entregado se captura en Datos › Entregado.</div>
        </div>
      )}
    </>
  );
}
