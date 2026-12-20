// Dirección propia de cada pestaña: /app/<sección>. Así Atrás, recargar y compartir el enlace conservan el lugar.
import type { TabId } from "./domain";

export const SLUG: Record<TabId, string> = {
  tablero: "", focos: "focos", tend: "tendencia", ent: "entregas-pt",
  ter: "envasado/multivac", mol: "envasado/tecnovac", mk: "envasado/termo-mk", embo: "envasado/embolsado", vac: "envasado/polar",
  cap: "captura", datos: "datos", rep: "reportes", bit: "bitacora", config: "configuracion",
  users: "usuarios", pago: "suscripcion", plat: "plataforma",
};

const TABS = Object.keys(SLUG) as TabId[];

export const pathOf = (t: TabId) => "/app" + (SLUG[t] ? "/" + SLUG[t] : "");

/** Pestaña de una dirección (/app/captura → "cap"); null si la dirección no existe. */
export const tabOfPath = (pathname: string): TabId | null => {
  const rest = pathname.replace(/^\/app\/?/, "").replace(/\/+$/, "");
  return TABS.find((t) => SLUG[t] === rest) ?? null;
};

export const tabOfSegments = (seg: string[] | undefined) => tabOfPath("/app/" + (seg ?? []).join("/"));
