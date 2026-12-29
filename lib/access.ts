// Control de acceso en el servidor: sesión + rol + módulo del paquete contratado.
// Cada ruta de la API pasa por authorize(); una sección apagada en el paquete responde 403 aunque se llame directo a la API.
import { NextResponse } from "next/server";
import { sql } from "./db";
import { getSession, missingTable, type Session } from "./auth";
import { fail } from "./http";
import { BLOCKED_MSG, CORE_MODULES, MODULE_IDS, TAB_MODULE, type ModuleId } from "./modules";
import { ROLES, type TabId } from "./domain";

type Db = ReturnType<typeof sql>;
export type Plan = { code: string; name: string };
export type Entitlements = { plan: Plan | null; enabled: ModuleId[]; configured: boolean };

// Módulos encendidos en esta instalación: los del paquete asignado, con los ajustes que el superadmin haya forzado.
// Sin paquete asignado (o antes de aplicar la migración) todo queda encendido, igual que antes de este cambio.
export async function loadEntitlements(db: Db = sql()): Promise<Entitlements> {
  try {
    const [sub, mods, ovr] = await db.transaction([
      db`select s.plan_code as code, p.name from subscription s join plans p on p.code = s.plan_code`,
      db`select pm.module from plan_modules pm join subscription s on s.plan_code = pm.plan_code`,
      db`select module, enabled from module_overrides`,
    ]);
    const plan = sub[0] ? { code: String(sub[0].code), name: String(sub[0].name) } : null;
    const on = new Set<ModuleId>(plan ? (mods.map((m) => m.module) as ModuleId[]) : MODULE_IDS);
    for (const o of ovr) (o.enabled ? on.add(o.module as ModuleId) : on.delete(o.module as ModuleId));
    for (const c of CORE_MODULES) on.add(c);
    if (!on.has("datos")) on.delete("importacion"); // importar escribe en los programas: depende de Programas y entregas
    return { plan, enabled: MODULE_IDS.filter((m) => on.has(m)), configured: true };
  } catch (e) {
    if (!missingTable(e)) throw e;
    return { plan: null, enabled: [...MODULE_IDS], configured: false };
  }
}

// Devuelve la sesión si la persona puede usar la ruta, o la respuesta de error lista para regresar.
//   roles: roles permitidos ("any" = cualquier usuario activo). El superadmin entra como Administrador.
//   module: módulo que debe estar encendido en el paquete. El superadmin no queda bloqueado (soporte).
export async function authorize(roles: readonly string[] | "any", module: ModuleId | null): Promise<Session | NextResponse> {
  const s = await getSession();
  if (!s) return fail("No autorizado.", 401);
  if (roles !== "any" && !roles.includes(s.role)) return fail("No autorizado.", 403);
  if (module && !s.superadmin) {
    const { enabled } = await loadEntitlements();
    if (!enabled.includes(module)) return fail(BLOCKED_MSG, 403);
  }
  return s;
}

export async function authorizeSuperadmin(): Promise<Session | NextResponse> {
  const s = await getSession();
  if (!s) return fail("No autorizado.", 401);
  return s.superadmin ? s : fail("No autorizado.", 403);
}

// Pestañas que ve una sesión: las de su rol que estén en el paquete; el superadmin ve todas las de su rol (la Plataforma está en /superadmin).
export function allowedTabs(s: Session, enabled: ModuleId[]): TabId[] {
  const base = ROLES[s.role];
  if (s.superadmin) return [...base];
  return base.filter((t) => { const m = TAB_MODULE[t]; return !m || enabled.includes(m); });
}
