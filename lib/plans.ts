import { sql } from "./db";
import { missingTable } from "./auth";
import type { PlanView } from "./plan-format";

type Db = ReturnType<typeof sql>;

// Paquetes con sus módulos, en orden. null si la migración de paquetes aún no se aplica.
export async function loadPlans(db: Db = sql(), onlyActive = false): Promise<PlanView[] | null> {
  try {
    const rows = await db`
      select p.code, p.name, p.description, p.price_month_mxn, p.price_year_mxn, p.price_note, p.sort_order, p.active,
             coalesce(array_agg(pm.module order by pm.module) filter (where pm.module is not null), '{}') as modules
      from plans p left join plan_modules pm on pm.plan_code = p.code
      where (${onlyActive}::boolean = false or p.active)
      group by p.code order by p.sort_order, p.code`;
    return rows.map((r) => ({
      code: String(r.code), name: String(r.name), description: r.description ?? null,
      priceMonth: r.price_month_mxn == null ? null : Number(r.price_month_mxn),
      priceYear: r.price_year_mxn == null ? null : Number(r.price_year_mxn), priceNote: r.price_note ?? null,
      sortOrder: Number(r.sort_order), active: r.active === true, modules: (r.modules ?? []) as string[],
    }));
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}
