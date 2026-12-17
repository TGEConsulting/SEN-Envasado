"use client";

import { useEffect, useMemo, useState } from "react";
import { monthLabel, sem } from "@/lib/domain";
import type { Dashboard as D } from "@/lib/dashboard";
import { Cargando, ErrorCarga } from "./Estados";

// Una serie por máquina. TGE UI no trae paleta de gráficas: azul TGE, verde de marca, azul de información, ámbar y gris (valores de tokens.css,
// en hex porque van en atributos SVG). Rojo no se usa para una máquina: en TGE UI el rojo solo significa error o vencido.
const COLORS = ["#003A71", "#0A9643", "#1D4ED8", "#B45309", "#64748B"];
type Ind = D["indicators"][number];
const mean = (a: (number | null)[]) => { const v = a.filter((x): x is number => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const fmt = (ind: Ind, v: number | null) => v == null ? "—" : ind.key === "par" ? `${Math.round(v)} min` : ind.key === "sob" ? (v >= 0 ? "+" : "") + (v * 100).toFixed(1) + "%" : (v * 100).toFixed(1) + "%";
const short = (ind: Ind, v: number | null) => v == null ? "–" : ind.key === "par" ? String(Math.round(v)) : ind.kind === "r" ? String(Math.round(v * 100)) : (v * 100).toFixed(1);

export default function Dashboard({ day }: { day: string }) {
  const [d, setD] = useState<D | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);
  const [ki, setKi] = useState(0);
  const [maq, setMaq] = useState<string>("all");

  useEffect(() => {
    let off = false;
    setD(null);
    (async () => {
      const r = await fetch(`/api/dashboard?day=${day}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudo cargar el dashboard.");
      setErr(""); setD(await r.json());
    })();
    return () => { off = true; };
  }, [intento, day]);

  const scope = useMemo(() => (d ? d.machines.map((_, i) => i).filter((i) => maq === "all" || d.machines[i] === maq) : []), [d, maq]);
  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!d) return <Cargando tarjetas={3} />;

  const ind = d.indicators[ki];
  const dailyMean = (k: number) => d.days.map((_, di) => mean(scope.map((mi) => d.values[k][mi][di])));
  const avgOf = (k: number, mi: number) => mean(d.values[k][mi]);

  const kpis = d.indicators.map((x, k) => {
    const dm = dailyMean(k), avg = mean(dm), have = dm.filter((v): v is number => v != null);
    let delta = "Sin comparación", dcol = "var(--tge-color-text-muted)";
    if (have.length >= 4) {
      const last = mean(have.slice(-3))!, prev = mean(have.slice(-6, -3))!, diff = last - prev;
      const good = x.kind === "r" ? diff > 0 : diff < 0;
      delta = `${diff > 0 ? "▲" : diff < 0 ? "▼" : "•"} ${diff >= 0 ? "+" : ""}${x.key === "par" ? Math.round(diff) + " min" : (diff * 100).toFixed(1) + " pts"} vs 3 días previos`;
      dcol = Math.abs(diff) < 1e-9 ? dcol : good ? "var(--tge-color-success)" : "var(--tge-color-danger)";
    }
    return { x, k, dm, avg, delta, dcol };
  });

  // gráfica de líneas por máquina
  const W = 800, H = 250, PL = 44, PR = 12, PT = 12, PB = 26;
  const vis = scope.map((mi) => ({ mi, vals: d.values[ki][mi] }));
  const all = vis.flatMap((v) => v.vals).filter((x): x is number => x != null);
  const lo = ind.kind === "r" ? Math.min(0.8, ...(all.length ? [Math.min(...all) - 0.03] : [])) : 0;
  const hi = ind.kind === "r" ? Math.max(1.1, ...(all.length ? [Math.max(...all) + 0.03] : [])) : Math.max(...all, ind.key === "par" ? 10 : 0.02) * 1.15;
  const X = (i: number) => PL + (d.days.length <= 1 ? 0 : (i / (d.days.length - 1)) * (W - PL - PR));
  const Y = (v: number) => PT + (1 - (v - lo) / (hi - lo || 1)) * (H - PT - PB);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => lo + t * (hi - lo));
  const heatMax = Math.max(...d.values[ki].flat().filter((x): x is number => x != null), 1e-9);

  return (
    <>
      <div>
        <div className="text-12 mb-6 fw-600 c-primary capitalize">{monthLabel(day)} · 1 al {Number(day.slice(8))}</div>
        <h1 className="m-0 text-44 lh-1_05 c-primary">Dashboard mensual</h1>
      </div>

      <div className="flex flex-wrap items-center gap-8 p-12-14 bg-primary-soft border-2-border rounded-14">
        <span className="text-13 fw-600 c-primary mr-4">Máquina</span>
        {(["all", ...d.machines] as string[]).map((m, i) => (
          <button key={m} onClick={() => setMaq(m)} aria-pressed={maq === m}
            className="toggle-solid text-14 fw-600 inline-flex items-center gap-8 p-8-14 rounded-999">
            <span className="w-10 h-10 rounded-50pct border-2-surface" style={{ background: i === 0 ? "var(--tge-color-text-subtle)" : COLORS[i - 1] }} />{m === "all" ? "Todas" : m}
          </button>
        ))}
      </div>

      <div className="grid cols-fit-170 gap-14">
        {kpis.map(({ x, k, dm, avg, delta, dcol }) => {
          const on = k === ki, st = x.kind === "r" && avg != null ? sem(avg).c : "var(--tge-color-primary)";
          const vals = dm.filter((v): v is number => v != null), mn = Math.min(...vals), mx = Math.max(...vals);
          const pts = dm.map((v, i) => (v == null ? null : `${(i / Math.max(dm.length - 1, 1)) * 100},${20 - (mx === mn ? 10 : ((v - mn) / (mx - mn)) * 18)}`)).filter(Boolean).join(" ");
          return (
            <button key={x.key} onClick={() => setKi(k)} aria-pressed={on}
              className="toggle-card text-left flex flex-col gap-4 p-14 rounded-12">
              <span className="text-12 fw-600 c-primary flex items-center gap-6"><span className="w-9 h-9 rounded-50pct" style={{ background: st }} />{x.label}</span>
              <span className="font-heading fw-700 text-34 lh-1_05">{fmt(x, avg)}</span>
              <svg viewBox="0 0 100 22" preserveAspectRatio="none" className="w-full h-22" aria-hidden="true"><polyline points={pts} fill="none" stroke="#003A71" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
              <span className="text-12 fw-600" style={{ color: dcol }}>{delta}</span>
            </button>
          );
        })}
      </div>

      <div className="blueprint p-18">
        <div className="flex justify-between items-baseline gap-8 flex-wrap mb-6">
          <span className="font-heading fw-700 text-21 c-primary">{ind.label} · tendencia diaria</span>
          <span className="muted text-12">{maq === "all" ? "Todas las máquinas" : maq} · {ind.kind === "r" ? "Línea punteada = 100%" : "Sin meta definida; menor es mejor"}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Tendencia diaria de ${ind.label}`}>
          {ticks.map((t) => <g key={t}><line x1={PL} x2={W - PR} y1={Y(t)} y2={Y(t)} stroke="#E2E8F0" /><text x={PL - 6} y={Y(t) + 4} fontSize="11" textAnchor="end" fill="#475569">{short(ind, t)}</text></g>)}
          {ind.kind === "r" && <line x1={PL} x2={W - PR} y1={Y(1)} y2={Y(1)} stroke="#003A71" strokeDasharray="5 4" />}
          {d.days.map((dd, i) => (i % Math.ceil(d.days.length / 16) === 0) && <text key={dd} x={X(i)} y={H - 6} fontSize="11" textAnchor="middle" fill="#475569">{Number(dd.slice(8))}</text>)}
          {vis.map(({ mi, vals }) => {
            const segs: string[] = []; let cur: string[] = [];
            vals.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur.join(" ")); cur = []; } else cur.push(`${X(i)},${Y(v)}`); });
            if (cur.length) segs.push(cur.join(" "));
            return <g key={mi}>{segs.map((p, j) => <polyline key={j} points={p} fill="none" stroke={COLORS[mi]} strokeWidth="2.5" />)}
              {vals.map((v, i) => v != null && <circle key={i} cx={X(i)} cy={Y(v)} r="3.5" fill={COLORS[mi]} />)}</g>;
          })}
        </svg>
        {all.length === 0 && <div className="muted text-13 p-6-0">Sin datos de este indicador en el mes.</div>}
        <div className="flex flex-wrap gap-8-18 mt-8">
          {scope.map((mi) => (
            <button key={mi} onClick={() => setMaq(maq === d.machines[mi] ? "all" : d.machines[mi])} className="cursor-pointer font-reset text-13 bg-none border-0 p-0 inline-flex items-center gap-7">
              <span className="w-14 h-4 rounded-2" style={{ background: COLORS[mi] }} /><strong className="fw-600">{d.machines[mi]}</strong><span className="muted">prom. {fmt(ind, avgOf(ki, mi))}</span>
            </button>))}
        </div>
      </div>

      <div className="blueprint p-18">
        <div className="font-heading fw-700 text-19 c-primary mb-10">Promedio del mes por máquina · {ind.label}</div>
        <div className="flex flex-col gap-10">
          {d.machines.map((m, mi) => { const v = avgOf(ki, mi), w = v == null ? 0 : ind.kind === "r" ? Math.min(v / 1.2, 1) : Math.min(Math.abs(v) / (heatMax || 1), 1);
            return (
              <div key={m} className="grid cols-barra items-center gap-10" style={{ opacity: maq === "all" || maq === m ? 1 : 0.35 }}>
                <button onClick={() => setMaq(maq === m ? "all" : m)} className="cursor-pointer font-reset fw-600 text-14 c-primary bg-none border-0 p-0 text-left">{m}</button>
                <div className="h-18 bg-bg rounded-6"><div className="h-full rounded-6" style={{ width: `${w * 100}%`, background: COLORS[mi] }} /></div>
                <span className="fw-700 text-15 text-right">{fmt(ind, v)}</span>
              </div>); })}
        </div>
      </div>

      <div className="blueprint p-18 overflow-x-auto">
        <div className="font-heading fw-700 text-19 c-primary mb-10">Mapa de calor por día · {ind.label}</div>
        <div className="min-w-640 flex flex-col gap-4">
          <div className="muted grid gap-3 text-12 fw-600 text-center" style={{ gridTemplateColumns: `84px repeat(${d.days.length},1fr)` }}>
            <span />{d.days.map((dd) => <span key={dd}>{Number(dd.slice(8))}</span>)}
          </div>
          {d.machines.map((m, mi) => (
            <div key={m} className="grid gap-3 items-center" style={{ gridTemplateColumns: `84px repeat(${d.days.length},1fr)` }}>
              <span className="text-13 fw-600 c-primary">{m}</span>
              {d.values[ki][mi].map((v, i) => {
                const s = v == null ? null : ind.kind === "r" ? sem(v) : null;
                const alpha = v == null ? 0 : 0.08 + 0.5 * Math.min(Math.abs(v) / heatMax, 1);
                const bg = v == null ? "transparent" : s ? s.t : `rgba(0,58,113,${alpha.toFixed(2)})`;
                // Con fondo azul fuerte el texto pasa a blanco para conservar el contraste.
                const ink = s ? s.i : alpha > 0.35 ? "var(--tge-color-on-primary)" : "var(--tge-color-text)";
                return <span key={i} className="text-center p-7-0 text-12 fw-600 rounded-5" style={{ background: bg, color: ink }}>{short(ind, v)}</span>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="p-12-14 text-13 bg-primary-soft c-primary-hover rounded-10">{d.note}</div>
    </>
  );
}
