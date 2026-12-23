"use client";

import { useEffect, useState } from "react";
import type { Mensual } from "@/lib/mensual";
import { Cargando, ErrorCarga } from "./Estados";

export default function TableroMensual({ day }: { day: string }) {
  const [d, setD] = useState<Mensual | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let off = false;
    setD(null);
    (async () => {
      const r = await fetch(`/api/mensual?day=${day}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudo cargar el tablero mensual.");
      setErr(""); setD(await r.json());
    })();
    return () => { off = true; };
  }, [intento, day]);

  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!d) return <Cargando tarjetas={3} />;
  const grid = `minmax(140px,1.4fr) repeat(${d.labels.length},1fr)`;

  return (
    <>
      <div>
        <div className="text-12 mb-6 fw-600 c-primary capitalize">{d.title} · {d.range}</div>
        <h1 className="m-0 text-44 lh-1_05 c-primary">Tablero mensual</h1>
      </div>
      <div className="grid-auto">
        {d.cards.map((c) => (
          <div key={c.title} className="blueprint p-18 flex flex-col gap-12">
            <div className="flex justify-between items-center gap-8">
              <span className="card-title">{c.title}</span>
              <span className="chip" style={{ background: c.st.t, color: c.st.i }}><span className="dot" style={{ background: c.st.c }} />{c.st.l}</span>
            </div>
            <div>
              <div className="font-heading fw-700 text-56 lh-1">{c.big}</div>
              <div className="muted text-13 fw-500">{c.bigLabel}</div>
            </div>
            <div>{c.lines.map((l) => (
              <div key={l.a} className="flex justify-between gap-12 text-14 p-6-0 border-t-1-border">
                <span className="muted">{l.a}</span><strong className="fw-600">{l.b}</strong></div>))}</div>
            <div className="muted text-12">{c.foot}</div>
          </div>
        ))}
      </div>
      <div className="blueprint p-16 overflow-x-auto">
        <div className="min-w-460 flex flex-col">
          <div className="card-title text-19 mb-8">Jornadas con registro</div>
          <div className="muted grid gap-6 pb-8 text-12 fw-600" style={{ gridTemplateColumns: grid }}>
            <span />{d.labels.map((l) => <span key={l} className="text-center">{l}</span>)}
          </div>
          {d.trend.map((r) => (
            <div key={r.group + r.label} className="grid gap-6 items-center p-4-0 border-t-1-border" style={{ gridTemplateColumns: grid }}>
              <span className="text-14"><span className="block text-12 fw-600 c-primary">{r.group}</span>{r.label}</span>
              {r.cells.map((c, i) => <span key={i} className="text-center p-8-0 text-14 fw-600" style={{ background: c.bg, color: c.ink }}>{c.t}</span>)}
            </div>
          ))}
        </div>
      </div>
      <div className="muted text-12">{d.note}</div>
    </>
  );
}
