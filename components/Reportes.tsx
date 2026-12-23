"use client";

import { useEffect, useMemo, useState } from "react";
import { MULTIVAC_IDS, MULTIVAC_NAMES } from "@/lib/config";
import { REPORT_LIST, REPORT_MACHINES, type ReportData } from "@/lib/reportes-meta";
import { Cargando, ErrorCarga } from "./Estados";

const fmt = (v: string | number) => (typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 3 }) : String(v ?? ""));
const numeric = (v: string | number) => typeof v === "number" || /^[-+]?[\d,.]+(%| min)?$/.test(String(v));

export default function Reportes({ day }: { day: string }) {
  const [rep, setRep] = useState<string>("tablero");
  const [machine, setMachine] = useState<string>("Tecnovac");
  const [product, setProduct] = useState<number>(MULTIVAC_IDS[0]);
  const [data, setData] = useState<ReportData | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);
  const [issued, setIssued] = useState("");

  const qs = useMemo(() => new URLSearchParams({ rep, day, machine, product: String(product) }).toString(), [rep, day, machine, product]);

  useEffect(() => {
    let off = false;
    (async () => {
      const r = await fetch(`/api/reportes?${qs}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudo generar el reporte.");
      setErr(""); setData(await r.json());
      setIssued(new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short" }));
    })();
    return () => { off = true; };
  }, [qs, intento]);

  const alignOf = (head: string[], rows: (string | number)[][]) => head.map((_, i) => (rows.length > 0 && rows.every((r) => r[i] === "" || numeric(r[i])) ? "right" : "left") as "left" | "right");
  const align = useMemo(() => (data ? alignOf(data.head, data.rows) : []), [data]);

  return (
    <>
      <div><div className="kicker">Reportes</div><h1 className="m-0 text-44 lh-1_05">Impresión y exportación</h1></div>
      <div className="flex flex-wrap gap-20 items-start-1">
        <div className="blueprint no-print p-16 flex flex-col gap-12 flex-0-0-280 max-w-full">
          <div className="card-title text-19">Reporte</div>
          <div className="flex flex-col gap-6">
            {REPORT_LIST.map((t) => (
              <button key={t.id} onClick={() => setRep(t.id)} aria-pressed={t.id === rep}
                className="toggle-outline text-left text-14 p-8-12">{t.label}</button>
            ))}
          </div>
          {rep === "batches" && (
            <>
              <div className="flex flex-col gap-4"><label htmlFor="r-maq" className="label">Máquina</label>
                <select id="r-maq" className="input" value={machine} onChange={(e) => setMachine(e.target.value)}>{REPORT_MACHINES.map((m) => <option key={m}>{m}</option>)}</select></div>
              {machine === "Multivac" && (
                <div className="flex flex-col gap-4"><label htmlFor="r-prod" className="label">Producto</label>
                  <select id="r-prod" className="input" value={product} onChange={(e) => setProduct(Number(e.target.value))}>{MULTIVAC_IDS.map((id) => <option key={id} value={id}>{MULTIVAC_NAMES[id]}</option>)}</select></div>
              )}
            </>
          )}
          <div className="flex flex-col gap-8">
            <button className="btn btn-primary" onClick={() => setTimeout(() => window.print(), 50)} disabled={!data}>Imprimir</button>
            <a className="btn btn-secondary" href={`/api/reportes/xlsx?${qs}`}>Exportar a Excel</a>
            <a className="btn btn-secondary" href={`/api/reportes/xlsx?${qs}&all=1`}>Libro completo (todas las hojas)</a>
          </div>
          <div className="muted text-12">El resumen usa el día elegido arriba. La bitácora muestra los últimos 1,000 movimientos sin importar el día.</div>
        </div>

        <div id="sen-report" className="blueprint p-24 overflow-x-auto flex-1-1-460 min-w-0">
          <div className="flex justify-between items-end gap-6-12 flex-wrap border-b-2-text pb-12 mb-14">
            <div className="flex items-baseline gap-10">
              <img src="/logo-1tinta.png" alt="La Quinta" className="h-48 w-auto self-center" />
              <span className="font-heading fw-800 text-26 c-primary">SEN</span>
              <span className="muted text-13">Sistema de Envasado</span>
            </div>
            <span className="muted text-12">Emitido {issued}</span>
          </div>
          {err ? <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} /> : !data ? <Cargando etiqueta="Generando el reporte" filas={6} /> : (<>
            <h2 className="m-0 text-28 lh-1_1">{data.name}</h2>
            <div className="muted text-13 m-2-0-12">{data.sub}</div>
            <table className="table min-w-420 text-13">
              <thead><tr>{data.head.map((h, i) => <th key={h + i} className={align[i] === "right" ? "num" : undefined}>{h}</th>)}</tr></thead>
              <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={align[j] === "right" ? "num" : undefined}>{fmt(v)}</td>)}</tr>)}</tbody>
            </table>
            {data.rows.length === 0 && <div className="muted p-16-0 text-14">Sin datos para este reporte.</div>}
            {(data.sections ?? []).map((sec) => { const al = alignOf(sec.head, sec.rows); return (
              <div key={sec.title} className="mt-22 overflow-x-auto">
                <div className="card-title text-17 mb-6">{sec.title}</div>
                <table className="table min-w-520 text-12">
                  <thead><tr>{sec.head.map((h, i) => <th key={h + i} className={al[i] === "right" ? "num" : undefined}>{h}</th>)}</tr></thead>
                  <tbody>{sec.rows.map((r, i) => <tr key={i} className={String(r[1]).startsWith("TOTAL") ? "fw-600" : undefined}>{r.map((v, j) => <td key={j} className={al[j] === "right" ? "num" : undefined}>{fmt(v)}</td>)}</tr>)}</tbody>
                </table>
              </div>); })}
            <div className="muted text-12 mt-10">{data.rows.length} fila(s)</div>
          </>)}
        </div>
      </div>
    </>
  );
}
