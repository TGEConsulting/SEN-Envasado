"use client";

import { useEffect, useState } from "react";
import type { Tendencia as T } from "@/lib/tendencia";
import { Cargando, ErrorCarga } from "./Estados";

export default function Tendencia({ day }: { day: string }) {
  const [d, setD] = useState<T | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let off = false;
    setD(null);
    (async () => {
      const r = await fetch(`/api/tendencia?day=${day}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudo cargar la tendencia.");
      setErr(""); setD(await r.json());
    })();
    return () => { off = true; };
  }, [intento, day]);

  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!d) return <Cargando tarjetas={3} />;
  const grid = `minmax(150px,1.4fr) repeat(${d.labels.length},1fr)`;

  return (
    <>
      <div><div className="kicker">Últimos {d.labels.length} días con información</div><h1 className="m-0 text-44 lh-1_05">Tendencia</h1></div>
      <div className="blueprint p-16 overflow-x-auto">
        <div className="min-w-520 flex flex-col">
          <div style={{ gridTemplateColumns: grid }} className="muted grid gap-6 pb-8 text-12 tracking-08em uppercase">
            <span />{d.labels.map((l) => <span key={l} className="text-center">{l}</span>)}
          </div>
          {d.rows.map((r) => (
            <div key={r.group + r.label} className="grid gap-6 items-center p-4-0 border-t-1-border" style={{ gridTemplateColumns: grid }}>
              <span className="text-14"><span className="block text-12 tracking-08em uppercase c-primary">{r.group}</span>{r.label}</span>
              {r.cells.map((c, i) => <span key={i} className="text-center p-8-0 text-14 fw-600" style={{ background: c.bg, color: c.ink }}>{c.t}</span>)}
            </div>
          ))}
        </div>
      </div>
      <div className="grid cols-fit-200 gap-16">
        {d.month.map((m) => (
          <div key={m.a} className="blueprint p-14">
            <div className="muted text-12 tracking-08em uppercase">{m.a}</div>
            <div className="font-heading fw-600 text-34 lh-1_1">{m.b}</div>
            <div className="muted text-12">{m.c}</div>
          </div>
        ))}
      </div>
    </>
  );
}
