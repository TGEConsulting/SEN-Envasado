// Módulos de SEN que se encienden y apagan por paquete (lista compartida entre servidor y pantalla).
import type { TabId } from "./domain";

export type ModuleId =
  | "tablero" | "envasado" | "captura" | "datos" | "importacion"
  | "focos" | "tendencia" | "reportes" | "bitacora" | "configuracion" | "usuarios";

export const MODULES: { id: ModuleId; label: string; desc: string }[] = [
  { id: "captura", label: "Captura de empaque", desc: "Captura por batch y por hora en cada máquina." },
  { id: "datos", label: "Programas y entregas", desc: "Programa de empaque y de entregas, y real del día (empaque, entregas e inventario)." },
  { id: "importacion", label: "Importar programa desde Excel", desc: "Carga del programa semanal desde un archivo .xlsx." },
  { id: "tablero", label: "Tablero", desc: "Tablero del día y mensual con semáforo." },
  { id: "envasado", label: "Detalle por máquina", desc: "Detalle de Entregas PT y de cada máquina de envasado." },
  { id: "focos", label: "Focos", desc: "Focos rojos del día." },
  { id: "tendencia", label: "Tendencia", desc: "Tendencia de cumplimiento por proceso." },
  { id: "reportes", label: "Reportes", desc: "Reportes en pantalla y exportación a Excel." },
  { id: "bitacora", label: "Bitácora", desc: "Historial de cambios con usuario, fecha y motivo." },
  { id: "configuracion", label: "Configuración", desc: "Horas esperadas, metas y tolerancias." },
  { id: "usuarios", label: "Usuarios", desc: "Invitaciones y altas de usuarios." },
];

export const MODULE_IDS = MODULES.map((m) => m.id);
export const isModule = (m: unknown): m is ModuleId => typeof m === "string" && (MODULE_IDS as string[]).includes(m);

// Siempre encendidos: sin ellos el cliente no puede administrar su propia instalación.
export const CORE_MODULES: ModuleId[] = ["usuarios", "configuracion"];

// Pestaña → módulo que la habilita. El panel de plataforma ya no es una pestaña: vive en /superadmin.
export const TAB_MODULE: Record<TabId, ModuleId | null> = {
  tablero: "tablero", ent: "envasado", ter: "envasado", mol: "envasado", mk: "envasado", embo: "envasado", vac: "envasado",
  cap: "captura", datos: "datos", focos: "focos", tend: "tendencia", rep: "reportes", bit: "bitacora",
  config: "configuracion", users: "usuarios", pago: null,
};

export const BLOCKED_MSG = "Esta sección no está incluida en el paquete contratado.";
