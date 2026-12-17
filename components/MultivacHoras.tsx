"use client";

import { computeHourly, HOURLY_PRODUCTS, type HRow } from "@/lib/multivac";


export default function MultivacHoras({ product, onProduct, rows, onChange, locked, starts, goals }: {
  starts: string[]; goals: (number | null)[]; product: number; onProduct: (id: number) => void; rows: HRow[]; locked: boolean;
  onChange: (i: number, k: keyof HRow, v: string) => void;
}) {
  const r = computeHourly(rows, starts, goals);
  const name = HOURLY_PRODUCTS.find(([id]) => id === product)?.[1] ?? "";
  const inp = (i: number, k: keyof HRow, w: number) => (
    <input className={`input input-cell w-${w}`} inputMode="numeric" value={rows[i][k]} disabled={locked}
      onChange={(e) => onChange(i, k, e.target.value)} aria-label={`${k} ${r.calc[i].ini}`} />
  );
  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="text-13 fw-600 c-primary">Producto de Multivac · un registro por producto</div>
        <div className="grid cols-fit-150 gap-8">
          {HOURLY_PRODUCTS.map(([id, label]) => {
            const on = id === product;
            return (
              <button key={id} onClick={() => onProduct(id)} aria-pressed={on}
                className="toggle-solid text-left p-10-14 rounded-12">
                <div className="fw-700 text-16">{label}</div>
                <div className="text-12 opacity-0_85">Artículo {id}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid cols-fit-160 gap-16">
        {r.kpis.map((k) => (
          <div key={k.label} className="blueprint p-14 flex flex-col gap-2 overflow-hidden">
            <div className="muted text-12 tracking-08em uppercase">{k.label}</div>
            <div className="font-heading fw-600 text-36 lh-1_05">{k.val}</div>
            <div className="muted text-12">{k.sub}</div>
            <div className="h-3 m-6-n14-n14" style={{ background: k.bar }} />
          </div>
        ))}
      </div>

      <div className="blueprint p-16 overflow-x-auto">
        <div className="flex justify-between items-baseline gap-8 flex-wrap mb-8">
          <div className="card-title text-19">Empaque diario · {name}</div>
          <span className="muted text-12">La meta por hora se configura en Configuración › Multivac. El resto se calcula.</span>
        </div>
        <table className="table min-w-1100">
          <thead><tr>
            <th>Hora inicio</th><th>Hora final</th><th className="num">Meta de piezas por empacar</th><th className="num">Piezas empacadas</th>
            <th className="num">Diferencias</th><th className="num">Rendimiento</th><th className="num">Almacenamiento</th>
            <th className="num">Paro por mto. (min)</th><th className="num">Cambios de bobina</th>
            <th className="num">Tiempo de cambio de bobina (min)</th><th className="num">Tiempo total trabajado</th>
          </tr></thead>
          <tbody>
            {r.calc.map((c, i) => (
              <tr key={c.ini}>
                <td>{c.ini}</td>
                <td><input className="input w-112 p-4-6 min-h-30" type="time" value={rows[i].fin} disabled={locked}
                  onChange={(e) => onChange(i, "fin", e.target.value)} aria-label={`hora final ${c.ini}`} /></td>
                <td className="num">{c.meta}</td>
                <td className="num">{inp(i, "pzs", 84)}</td>
                <td className="num">{c.diff}</td>
                <td className="num"><span className="p-2-6" style={{ background: c.est ? c.est.t : "transparent", color: c.est ? c.est.i : "var(--tge-color-text-muted)" }}>{c.rend}</span></td>
                <td className="num">{inp(i, "alm", 84)}</td>
                <td className="num">{inp(i, "paro", 64)}</td>
                <td className="num">{inp(i, "bob", 64)}</td>
                <td className="num">{inp(i, "tcb", 72)}</td>
                <td className="num">{c.trab}</td>
              </tr>
            ))}
            <tr className="fw-600">
              <td colSpan={2} className="tracking-08em uppercase text-12">Acumulado</td>
              <td className="num">{r.acc.meta}</td><td className="num">{r.acc.pzs}</td><td className="num">{r.acc.diff}</td><td className="num">{r.acc.rend}</td>
              <td className="num">{r.acc.alm}</td><td className="num">{r.acc.paro}</td><td className="num">{r.acc.bob}</td>
              <td className="num">{r.acc.tcb}</td><td className="num">{r.acc.trab}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-8">
        {r.warns.map((w, i) => (
          <div key={i} className="p-10-12 text-13" style={{ background: w.s.t, color: w.s.i, border: `1px solid ${w.s.c}` }}>
            <strong className="fw-600">{w.h}</strong> {w.m}
          </div>
        ))}
      </div>
    </>
  );
}
