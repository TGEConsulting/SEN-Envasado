// Formato de precios de paquetes (sin acceso a la base: se usa en servidor y en pantalla).
export type Period = "mensual" | "anual";
export type PlanView = {
  code: string; name: string; description: string | null; priceMonth: number | null; priceYear: number | null;
  priceNote: string | null; sortOrder: number; active: boolean; modules: string[];
};

const mxn = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const priceOf = (p: Pick<PlanView, "priceMonth" | "priceYear">, period: Period) => (period === "anual" ? p.priceYear : p.priceMonth);

// Un precio por escrito: "$1,990 MXN al mes más IVA", o null si ese periodo no tiene monto.
export function periodLabel(p: Pick<PlanView, "priceMonth" | "priceYear" | "priceNote">, period: Period) {
  const v = priceOf(p, period);
  if (v == null) return null;
  return `${mxn(v)} MXN ${period === "anual" ? "al año" : "al mes"}${p.priceNote ? ` ${p.priceNote}` : ""}`;
}

// Los dos precios del paquete: "$1,990 MXN al mes o $19,900 MXN al año, más IVA"; "Precio por definir" sin montos.
export function priceLabel(p: Pick<PlanView, "priceMonth" | "priceYear" | "priceNote">) {
  const parts = [p.priceMonth != null && `${mxn(p.priceMonth)} MXN al mes`, p.priceYear != null && `${mxn(p.priceYear)} MXN al año`].filter(Boolean);
  if (!parts.length) return "Precio por definir";
  return `${parts.join(" o ")}${p.priceNote ? `, ${p.priceNote}` : ""}`;
}
