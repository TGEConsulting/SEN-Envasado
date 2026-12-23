"use client";

import { useEffect, useState } from "react";
import { A, G, R, dayLong, type TabId } from "@/lib/domain";
import type { TableroData } from "@/lib/tablero";
import TableroMensual from "./TableroMensual";
import Dashboard from "./Dashboard";
import { Cargando, ErrorCarga } from "./Estados";

export type Mode = "dia" | "mes" | "dash";

export default function Tablero({ day, mode, onMode, canOpen, onOpen }: { day: string; mode: Mode; onMode: (m: Mode) => void; canOpen: (t: TabId) => boolean; onOpen: (t: TabId) => void }) {
  const [data, setData] = useState<TableroData | null>(null);
  const [err, setErr] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (mode !== "dia") return;
    let off = false;
    (async () => {
      const r = await fetch(`/api/tablero?day=${day}`);
      if (off) return;
      if (!r.ok) return setErr("No se pudo cargar el tablero.");
      const j: TableroData = await r.json();
      setErr(""); setData(j);
    })();
    return () => { off = true; };
  }, [intento, day, mode]);

  const toggle = (
    <div className="seg no-print self-start">
      {([["dia", "Tablero del día"], ["mes", "Tablero mensual"], ["dash", "Dashboard"]] as [Mode, string][]).map(([m, t]) => (
        <label key={m} className="seg-opt"><input type="radio" name="tmode" checked={mode === m} onChange={() => onMode(m)} />{t}</label>
      ))}
    </div>
  );
  if (mode === "mes") return <>{toggle}<TableroMensual day={day} /></>;
  if (mode === "dash") return <>{toggle}<Dashboard day={day} /></>;

  if (err) return <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />;
  if (!data) return <Cargando tarjetas={3} />;

  return (
    <>
      {toggle}
      <div>
        <div className="kicker">Jornada {dayLong(data.day)}</div>
        <h1 className="m-0 text-44 lh-1_05 max-w-900 text-pretty">{data.headline}</h1>
      </div>

      <div className="grid-auto">
        {data.cards.map((c) => {
          const open = !!c.tab && canOpen(c.tab as TabId);
          return (
            <div key={c.title} className={open ? "blueprint p-18 flex flex-col gap-12 cursor-pointer" : "blueprint p-18 flex flex-col gap-12"} role={open ? "button" : undefined} tabIndex={open ? 0 : undefined}
              onClick={open ? () => onOpen(c.tab as TabId) : undefined}
              onKeyDown={open ? (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onOpen(c.tab as TabId); } } : undefined} >
              <div className="flex justify-between items-center gap-8">
                <span className="card-title">{c.title}</span>
                <span className="chip" style={{ background: c.st.t, color: c.st.i }}>
                  <span className="dot" style={{ background: c.st.c }} />{c.st.l}
                </span>
              </div>
              <div>
                <div className="font-heading fw-600 text-64 lh-1">{c.big}</div>
                <div className="muted text-12 tracking-08em uppercase">{c.bigLabel}</div>
              </div>
              <div>
                {c.lines.map((l) => (
                  <div key={l.a} className="flex justify-between gap-12 text-14 p-6-0 border-t-1-border">
                    <span className="muted">{l.a}</span><strong className="fw-600">{l.b}</strong>
                  </div>
                ))}
              </div>
              <div className="muted text-12">{c.foot}</div>
            </div>
          );
        })}
      </div>

      <div className="grid cols-fit-220 border-1-border">
        <div className="p-12-16 font-heading fw-700 text-19 c-primary flex items-center">
          Acumulado al corte
        </div>
        {data.month.map((m) => (
          <div key={m.a} className="p-12-16 border-l-1-border">
            <div className="muted text-12 tracking-08em uppercase">{m.a}</div>
            <div className="font-heading fw-600 text-26">{m.b}</div>
          </div>
        ))}
      </div>

      <div className="muted flex flex-wrap gap-16 text-12 items-center">
        <span>Semáforo</span>
        {[[G, "verde ≥ 98%"], [A, "amarillo 95–98%"], [R, "rojo < 95%"]].map(([s, t]) => (
          <span key={t as string} className="inline-flex gap-6 items-center">
            <span className="dot w-10 h-10" style={{ background: (s as typeof G).c }} />{t as string}
          </span>
        ))}
      </div>
    </>
  );
}
