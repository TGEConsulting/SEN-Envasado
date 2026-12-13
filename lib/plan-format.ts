// Formato de precios de paquetes (sin acceso a la base: se usa en servidor y en pantalla).
export type Period = "mensual" | "anual";
export type PlanView = {
  code: string; name: string; description: string | null; price: number | null;
  period: Period; priceNote: string | null; sortOrder: number; active: boolean; modules: string[];
};

const mxn = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 0, maximumFractionDigits: 2 });

// Precio por escrito: "$12,000 MXN al año más IVA", o "Precio por definir" mientras no tenga monto.
export function priceLabel(p: Pick<PlanView, "price" | "period" | "priceNote">) {
  if (p.price == null) return "Precio por definir";
  return `${mxn(p.price)} MXN ${p.period === "anual" ? "al año" : "al mes"}${p.priceNote ? ` ${p.priceNote}` : ""}`;
}
