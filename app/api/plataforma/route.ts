// Panel de plataforma (solo superadmin): paquetes, precios, módulos por paquete, paquete de esta instalación y ajustes por módulo.
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { authorizeSuperadmin, loadEntitlements } from "@/lib/access";
import { loadPlans } from "@/lib/plans";
import { loadBilling } from "@/lib/billing";
import { stripeConfigured } from "@/lib/stripe";
import { priceLabel } from "@/lib/plan-format";
import { CORE_MODULES, MODULES, isModule } from "@/lib/modules";

const NOT_READY = "Falta aplicar la migración de paquetes (db/migrations/2026-12-13_superadmin_paquetes.sql).";
const txt = (v: unknown, max: number) => { const t = String(v ?? "").trim().slice(0, max); return t || null; };

export async function GET() {
  const s = await authorizeSuperadmin();
  if (s instanceof Response) return s;
  const db = sql();
  const plans = await loadPlans(db);
  if (!plans) return NextResponse.json({ configured: false, message: NOT_READY, modules: MODULES, core: CORE_MODULES });
  const [sub, ovr, ent, billing] = await Promise.all([
    db`select plan_code from subscription`,
    db`select module, enabled from module_overrides`,
    loadEntitlements(db),
    loadBilling(db),
  ]);
  return NextResponse.json({
    configured: true, modules: MODULES, core: CORE_MODULES, plans,
    current: sub[0]?.plan_code ?? null,
    overrides: Object.fromEntries(ovr.map((o) => [o.module, o.enabled === true])),
    enabled: ent.enabled,
    billing, stripe: stripeConfigured(),
  });
}

export async function PUT(req: Request) {
  const s = await authorizeSuperadmin();
  if (s instanceof Response) return s;
  const b = await body(req);
  const db = sql();
  const plans = await loadPlans(db);
  if (!plans) return fail(NOT_READY, 409);
  const reason = txt(b.reason, 300) ?? "Cambio en el panel de plataforma";
  const log = (program: string, oldV: string | null, newV: string | null) =>
    db`insert into audit_log (user_id, program, old_value, new_value, reason) values (${s.uid}, ${program}, ${oldV}, ${newV}, ${reason})`;

  if (b.action === "plan") {
    const p = (b.plan ?? {}) as Record<string, unknown>;
    const code = String(p.code ?? "");
    if (!/^[a-z0-9_]{2,32}$/.test(code)) return fail("Clave de paquete no válida (minúsculas, números y _).");
    const name = txt(p.name, 60);
    if (!name) return fail("Escribe el nombre del paquete.");
    // Precio vacío = por definir. Cualquier otro valor: pesos con hasta 2 decimales.
    const money = (v: unknown): number | null | "bad" => {
      if (v === null || v === undefined || String(v).trim() === "") return null;
      const n = Number(v);
      return !Number.isFinite(n) || n < 0 || n > 99_999_999 || Math.abs(Math.round(n * 100) - n * 100) > 1e-6 ? "bad" : n;
    };
    const priceMonth = money(p.priceMonth), priceYear = money(p.priceYear);
    if (priceMonth === "bad") return fail("Precio mensual no válido.");
    if (priceYear === "bad") return fail("Precio anual no válido.");
    const mods = Array.isArray(p.modules) ? p.modules : [];
    if (!mods.every(isModule)) return fail("Módulo no válido.");
    const modules = [...new Set([...mods, ...CORE_MODULES])];
    const sortOrder = Number.isInteger(Number(p.sortOrder)) ? Number(p.sortOrder) : 0;
    const active = p.active !== false;
    const before = plans.find((x) => x.code === code);
    const after = { name, priceMonth, priceYear, priceNote: txt(p.priceNote, 60) };
    await db.transaction([
      db`insert into plans (code, name, description, price_month_mxn, price_year_mxn, price_note, sort_order, active, updated_at)
         values (${code}, ${name}, ${txt(p.description, 300)}, ${priceMonth}, ${priceYear}, ${after.priceNote}, ${sortOrder}, ${active}, now())
         on conflict (code) do update set name = excluded.name, description = excluded.description, price_month_mxn = excluded.price_month_mxn,
           price_year_mxn = excluded.price_year_mxn, price_note = excluded.price_note, sort_order = excluded.sort_order, active = excluded.active, updated_at = now()`,
      db`delete from plan_modules where plan_code = ${code}`,
      db`insert into plan_modules (plan_code, module) select ${code}, unnest(${modules}::text[])`,
      log(`Plataforma · Paquete ${name}`,
        before ? `${priceLabel(before)} · ${before.modules.length} módulos${before.active ? "" : " · inactivo"}` : null,
        `${priceLabel(after)} · ${modules.length} módulos${active ? "" : " · inactivo"}`),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "subscription") {
    const code = b.planCode == null || b.planCode === "" ? null : String(b.planCode);
    if (code && !plans.some((x) => x.code === code)) return fail("Ese paquete no existe.");
    const cur = (await db`select plan_code from subscription`)[0]?.plan_code ?? null;
    await db.transaction([
      code
        ? db`insert into subscription (id, plan_code, updated_at, updated_by) values (true, ${code}, now(), ${s.uid})
             on conflict (id) do update set plan_code = excluded.plan_code, updated_at = now(), updated_by = excluded.updated_by`
        : db`delete from subscription`,
      log("Plataforma · Paquete contratado", cur ?? "Sin paquete", code ?? "Sin paquete"),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "override") {
    if (!isModule(b.module)) return fail("Módulo no válido.");
    const mode = b.mode;
    if (mode !== "plan" && mode !== "on" && mode !== "off") return fail("Ajuste no válido.");
    if (mode === "off" && CORE_MODULES.includes(b.module)) return fail("Ese módulo siempre está encendido.");
    const label = MODULES.find((m) => m.id === b.module)!.label;
    const cur = (await db`select enabled from module_overrides where module = ${b.module}`)[0];
    const show = (v: boolean | undefined) => (v === undefined ? "Según paquete" : v ? "Encendido" : "Apagado");
    await db.transaction([
      mode === "plan"
        ? db`delete from module_overrides where module = ${b.module}`
        : db`insert into module_overrides (module, enabled, updated_at, updated_by) values (${b.module}, ${mode === "on"}, now(), ${s.uid})
             on conflict (module) do update set enabled = excluded.enabled, updated_at = now(), updated_by = excluded.updated_by`,
      log(`Plataforma · Módulo ${label}`, show(cur ? cur.enabled === true : undefined), show(mode === "plan" ? undefined : mode === "on")),
    ]);
    return NextResponse.json({ ok: true });
  }

  return fail("Acción no válida.");
}
