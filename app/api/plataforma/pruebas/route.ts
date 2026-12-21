// Altas de prueba (solo superadmin de la instalación principal): lista con filtros, exportación CSV,
// días de prueba para altas nuevas, extender una prueba y marcar una cuenta como contratada.
import { NextResponse } from "next/server";
import { mainDb, tenantDb } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { missingTable } from "@/lib/auth";
import { authorizeSuperadmin } from "@/lib/access";
import { loadPlans } from "@/lib/plans";
import { isTenant } from "@/lib/session-cookie";
import { markContracted, trialDays } from "@/lib/trials";

export const dynamic = "force-dynamic";
const NOT_READY = "Falta aplicar la migración de altas de prueba (db/migrations/2026-12-18_altas_prueba.sql).";
const ESTADOS = ["pendiente", "en_prueba", "vencida", "contratada"] as const;
const ESTADO_LABEL: Record<string, string> = { pendiente: "Sin verificar", en_prueba: "En prueba", vencida: "Prueba vencida", contratada: "Contratada" };
const isDate = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Celda CSV: entre comillas y sin fórmulas (una celda que empieza con = + - @ se abre como texto en Excel).
const cell = (v: unknown) => {
  let t = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const s = await authorizeSuperadmin();
  if (s instanceof Response) return s;
  const q = new URL(req.url).searchParams;
  const estado = ESTADOS.find((e) => e === q.get("estado")) ?? null;
  const texto = (q.get("q") ?? "").trim().slice(0, 100);
  const like = texto ? `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const desde = isDate(q.get("desde")) ? q.get("desde") : null;
  const hasta = isDate(q.get("hasta")) ? q.get("hasta") : null;
  const csv = q.get("format") === "csv";
  const db = mainDb();
  let rows;
  try {
    // Fechas de los filtros y del CSV en hora del centro de México.
    rows = await db`
      select * from (
        select id, created_at, name, company, email, phone, verified_at, trial_days, trial_start, trial_end, contracted_at, plan_code,
               case when contracted_at is not null then 'contratada' when verified_at is null then 'pendiente'
                    when trial_end > now() then 'en_prueba' else 'vencida' end as estado
        from trial_signups
        where (${desde}::date is null or (created_at at time zone 'America/Mexico_City')::date >= ${desde}::date)
          and (${hasta}::date is null or (created_at at time zone 'America/Mexico_City')::date <= ${hasta}::date)
          and (${like}::text is null or name ilike ${like} or company ilike ${like} or email ilike ${like} or phone ilike ${like})
      ) t
      where (${estado}::text is null or estado = ${estado})
      order by created_at desc
      limit ${csv ? 10000 : 500}`;
  } catch (e) {
    if (missingTable(e)) return csv ? fail(NOT_READY, 409) : NextResponse.json({ configured: false, message: NOT_READY });
    throw e;
  }

  if (csv) {
    const f = (d: unknown) => (d ? new Date(d as string).toLocaleString("sv-SE", { timeZone: "America/Mexico_City" }).slice(0, 16) : "");
    const head = ["Fecha de alta", "Nombre", "Empresa", "Correo", "Teléfono", "Correo verificado", "Inicio de prueba", "Fin de prueba", "Días de prueba", "Estado", "Contrató", "Paquete", "Fecha de contratación"];
    const lines = rows.map((r) => [
      f(r.created_at), r.name, r.company, r.email, r.phone, r.verified_at ? "Sí" : "No", f(r.trial_start), f(r.trial_end),
      r.trial_days ?? "", ESTADO_LABEL[r.estado], r.contracted_at ? "Sí" : "No", r.plan_code ?? "", f(r.contracted_at),
    ].map(cell).join(","));
    const name = `sen-altas-prueba-${new Date().toISOString().slice(0, 10)}.csv`;
    return new NextResponse("\uFEFF" + [head.map(cell).join(","), ...lines].join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  }

  const [counts, days, plans] = await Promise.all([
    db`select case when contracted_at is not null then 'contratada' when verified_at is null then 'pendiente'
                   when trial_end > now() then 'en_prueba' else 'vencida' end as estado, count(*)::int as n
       from trial_signups group by 1`,
    trialDays(db), loadPlans(db, true),
  ]);
  return NextResponse.json({
    configured: true, trialDays: days, plans: (plans ?? []).map((p) => ({ code: p.code, name: p.name })),
    counts: Object.fromEntries(counts.map((c) => [c.estado, c.n])),
    rows: rows.map((r) => ({
      id: Number(r.id), createdAt: r.created_at, name: r.name, company: r.company, email: r.email, phone: r.phone,
      verifiedAt: r.verified_at, trialStart: r.trial_start, trialEnd: r.trial_end, trialDays: r.trial_days,
      contractedAt: r.contracted_at, planCode: r.plan_code, estado: r.estado,
    })),
  });
}

export async function PUT(req: Request) {
  const s = await authorizeSuperadmin();
  if (s instanceof Response) return s;
  const b = await body(req);
  const db = mainDb();
  const log = (program: string, oldV: string | null, newV: string | null, reason: string) =>
    db`insert into audit_log (user_id, program, old_value, new_value, reason) values (${s.uid}, ${program}, ${oldV}, ${newV}, ${reason})`;

  if (b.action === "dias") {
    const days = Number(b.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) return fail("Escribe de 1 a 365 días.");
    const before = await trialDays(db);
    try {
      await db.transaction([
        db`insert into platform_settings (key, value, updated_at, updated_by) values ('trial_days', ${JSON.stringify(days)}::jsonb, now(), ${s.uid})
           on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`,
        log("Plataforma · Días de prueba", String(before), String(days), "Cambio en altas de prueba"),
      ]);
    } catch (e) {
      if (missingTable(e)) return fail(NOT_READY, 409);
      throw e;
    }
    return NextResponse.json({ ok: true });
  }

  const id = Number(b.id);
  if (!Number.isInteger(id)) return fail("Alta no válida.");
  const row = (await db`select email, verified_at, tenant_schema, trial_end, contracted_at from trial_signups where id = ${id}`.catch(() => []))[0];
  if (!row) return fail("Esa alta no existe.", 404);
  if (!row.verified_at || !isTenant(row.tenant_schema)) return fail("Esa alta aún no verifica su correo.");

  if (b.action === "extender") {
    const days = Number(b.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) return fail("Escribe de 1 a 365 días.");
    // Se suma desde hoy si ya venció, o desde el fin actual si sigue en prueba.
    const [upd] = await db.transaction([
      db`update trial_signups set trial_end = greatest(trial_end, now()) + make_interval(days => ${days}::int), updated_at = now()
         where id = ${id} returning trial_end`,
      log(`Plataforma · Prueba de ${row.email}`, new Date(row.trial_end).toISOString().slice(0, 10), `+${days} días`, "Prueba extendida"),
    ]);
    return NextResponse.json({ ok: true, trialEnd: upd[0]?.trial_end });
  }

  if (b.action === "contratar") {
    const code = String(b.planCode ?? "");
    const plans = await loadPlans(db);
    if (!plans?.some((p) => p.code === code)) return fail("Ese paquete no existe.");
    // Pago fuera de Stripe (transferencia, factura): el superadmin asigna el paquete a la cuenta de prueba.
    const t = tenantDb(row.tenant_schema);
    await t.transaction([
      t`insert into subscription (id, plan_code, updated_at) values (true, ${code}, now())
        on conflict (id) do update set plan_code = excluded.plan_code, updated_at = now()`,
      t`insert into audit_log (program, old_value, new_value, reason) values ('Plataforma · Paquete contratado', 'Prueba', ${code}, 'Asignado por TGE Consulting')`,
    ]);
    await markContracted(row.tenant_schema, code);
    await log(`Plataforma · Prueba de ${row.email}`, row.contracted_at ? "Contratada" : "Prueba", `Contratada: ${code}`, "Paquete asignado");
    return NextResponse.json({ ok: true });
  }

  return fail("Acción no válida.");
}
