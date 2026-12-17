"use client";

import { useEffect, useState } from "react";
import { dayLong } from "@/lib/domain";
import type { Focos as F } from "@/lib/focos";
import { Cargando, ErrorCarga } from "./Estados";

export default function Focos({ day }: { day: string }) {
  const [d, setD] = useState<F | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const key = `sen-focos-${day}`;

  useEffect(() => {
    let off = false;
    setD(null);
    (async () => {
      const r = await fetch(`/api/focos?day=${day}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudieron cargar los focos.");
      setErr(""); setD(await r.json());
    })();
    try { setDone(JSON.parse(localStorage.getItem(key) ?? "{}")); } catch { setDone({}); }
    return () => { off = true; };
  }, [intento, day, key]);

  const toggle = (i: number) => setDone((p) => {
    const n = { ...p, [i]: !p[i] };
    try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* sin almacenamiento: solo en pantalla */ }
    return n;
  });

  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!d) return <Cargando tarjetas={3} />;

  return (
    <div id="sen-report" className="flex flex-col gap-20">
      <div className="flex flex-wrap justify-between items-end gap-12">
        <div>
          <div className="kicker">Jornada {dayLong(d.day)}</div>
          <h1 className="m-0 text-44 lh-1_05 max-w-760 text-pretty">{d.headline}</h1>
        </div>
        <button className="btn btn-secondary no-print" onClick={() => setTimeout(() => window.print(), 50)}>Exportar PDF</button>
      </div>

      <div className="grid cols-fit-300 gap-16">
        {d.alerts.length === 0 && <div className="blueprint p-16">Sin información para generar focos.</div>}
        {d.alerts.map((a, i) => (
          <div key={i} className="blueprint p-16 flex flex-col gap-6">
            <span className="self-start text-12 p-2-8 inline-flex gap-6 items-center" style={{ background: a.st.t, color: a.st.i }}>
              <span className="dot" style={{ background: a.st.c }} />{a.tag}
            </span>
            <strong className="fw-600 text-16">{a.h}</strong>
            <span className="text-14 c-text">{a.m}</span>
          </div>
        ))}
      </div>

      <div className="blueprint p-18">
        <div className="card-title mb-8">Para la reunión</div>
        {d.checks.map((t, i) => (
          <label key={i} className="flex gap-10 items-center cursor-pointer text-15 p-8-0 border-t-1-border">
            <input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} className="accent-primary w-16 h-16" />
            <span className={done[i] ? "line-through" : undefined}>{t}</span>
          </label>
        ))}
        <div className="muted no-print text-12 mt-8">Las marcas se guardan solo en este navegador.</div>
      </div>
    </div>
  );
}
