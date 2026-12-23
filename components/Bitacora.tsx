"use client";

import { useEffect, useState } from "react";
import { Cargando, ErrorCarga, Vacio } from "./Estados";

type L = { ts: string; usuario: string; program: string; day: string | null; article_id: number | null; description: string | null; old_value: string | null; new_value: string | null; reason: string };
const num = (v: string | null) => (v != null && v !== "" && isFinite(Number(v)) ? Number(v) : null);
const fmt = (v: string | null) => (num(v) != null ? Number(v).toLocaleString("en-US") : v ?? "—");
const diff = (a: string | null, b: string | null) => {
  const x = num(a), y = num(b);
  return x == null || y == null ? "—" : (y - x > 0 ? "+" : "") + (y - x).toLocaleString("en-US");
};

export default function Bitacora() {
  const [rows, setRows] = useState<L[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [vis, setVis] = useState(50);
  const [cargado, setCargado] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await fetch(`/api/bitacora?limit=300&q=${encodeURIComponent(q)}`);
      if (!r.ok) return setErr("No se pudo cargar la bitácora.");
      const j = await r.json(); setErr(""); setRows(j.rows); setTotal(j.total); setVis(50); setCargado(true);
    }, 250);
    return () => clearTimeout(t);
  }, [q, intento]);

  return (
    <>
      <div><div className="kicker">Auditoría</div><h1 className="m-0 text-44 lh-1_05">Bitácora de programas</h1></div>
      {err && <ErrorCarga mensaje={err} onReintentar={() => { setErr(""); setIntento((n) => n + 1); }} />}
      <div className="flex flex-col gap-4 max-w-420">
        <label htmlFor="b-q" className="text-12 c-text-muted">Buscar (usuario, programa, artículo o motivo)</label>
        <input id="b-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="blueprint p-16 overflow-x-auto">
        <div className="flex justify-between items-baseline gap-8 flex-wrap mb-8">
          <div className="card-title text-19">Bitácora de cambios · programas y configuración</div>
          <span className="muted text-12">Mostrando {Math.min(vis, rows.length)} de {total.toLocaleString("en-US")} · hora de Ciudad de México</span>
        </div>
        {!cargado && !err ? <Cargando etiqueta="Cargando la bitácora" filas={6} /> : rows.length === 0 ? (
          q ? <Vacio titulo="Sin resultados para esa búsqueda" descripcion="Prueba con otro usuario, programa, artículo o motivo." />
            : <Vacio titulo="Sin cambios registrados" descripcion="Cada modificación guardada queda aquí con fecha, usuario, valor anterior, valor nuevo y motivo." />
        ) : (
          <table className="table min-w-820">
            <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Programa</th><th>Artículo</th><th className="text-right">Anterior</th><th className="text-right">Nuevo</th><th className="text-right">Cambio</th><th>Motivo</th></tr></thead>
            <tbody>
              {rows.slice(0, vis).map((l, i) => (
                <tr key={i}>
                  <td className="nowrap">{l.ts}</td><td>{l.usuario}</td>
                  <td>{l.program}{l.day && <span className="muted block text-12">Día {l.day}</span>}</td>
                  <td>{l.article_id ?? "—"}{l.description && <span className="muted block text-12">{l.description}</span>}</td>
                  <td className="text-right">{fmt(l.old_value)}</td><td className="text-right fw-600">{fmt(l.new_value)}</td>
                  <td className="text-right">{diff(l.old_value, l.new_value)}</td><td>{l.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows.length > vis && <button type="button" className="btn btn-secondary mt-16" onClick={() => setVis((v) => v + 100)}>Mostrar más ({rows.length - vis} restantes cargadas)</button>}
      </div>
    </>
  );
}
