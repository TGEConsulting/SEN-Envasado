import { neon, NeonQueryPromise, type NeonQueryFunction } from "@neondatabase/serverless";
import { cookiePayload, isTenant } from "./session-cookie";

export type Db = NeonQueryFunction<false, false>;
type Raw = NeonQueryPromise<false, false>;

function url() {
  const u = process.env.DATABASE_URL;
  if (!u) throw new Error("Falta DATABASE_URL (cadena de conexión de Neon).");
  return u;
}

// Instalación principal (esquema public), sin importar quién llama. Para tablas de la plataforma
// (altas de prueba, directorio de correos, ajustes de plataforma, eventos de Stripe).
export function mainDb(): Db {
  return neon(url());
}

// Cuentas de prueba: cada una vive en su propio esquema (prueba_<id>) con las mismas tablas que la instalación,
// así una cuenta nueva nunca ve los datos de otra ni los de la instalación principal.
// Cada consulta corre en una transacción que primero fija search_path solo a ese esquema (set_config local);
// una tabla que no exista en el esquema falla en vez de leer la de otra cuenta.
function scoped(resolve: () => Promise<string | null>): Db {
  const base = neon(url());
  let memo: Promise<string | null> | null = null;
  const tenant = () => (memo ??= resolve());
  const setPath = (t: string) => base`select set_config('search_path', ${t}, true)` as Raw;

  const wrap = (raw: Raw): Raw => new NeonQueryPromise<false, false>(async (qd, opts) => {
    const t = await tenant();
    if (!t) return raw.execute(qd, opts);
    const res = (await raw.execute([setPath(t).queryData, qd as Raw["queryData"]], [{}, (opts ?? {}) as object] as never)) as unknown[];
    return res[1];
  }, raw.queryData, raw.opts);

  const fn = ((strings: TemplateStringsArray, ...values: unknown[]) => wrap(base(strings, ...values) as Raw)) as unknown as Db;
  const extra = {
    query: (q: string, params?: unknown[]) => wrap(base.query(q, params) as Raw),
    unsafe: base.unsafe,
    transaction: async (qs: Raw[] | ((s: unknown) => unknown), opts?: object) => {
      if (!Array.isArray(qs)) throw new Error("transaction(): usa la forma con arreglo de consultas.");
      const t = await tenant();
      if (!t) return base.transaction(qs, opts as never);
      const res = await base.transaction([setPath(t), ...qs], opts as never);
      return res.slice(1);
    },
  };
  return Object.assign(fn, extra) as unknown as Db;
}

export function tenantDb(t: string): Db {
  if (!isTenant(t)) throw new Error("Cuenta de prueba no válida.");
  return scoped(async () => t);
}

// Esquema de la sesión actual (cuenta de prueba) o null (instalación principal).
export async function currentTenant(): Promise<string | null> {
  const p = await cookiePayload();
  return p?.t ?? null;
}

// Cliente SQL de Neon (HTTP, apto para funciones serverless de Vercel) para la cuenta de la sesión actual.
// Sin sesión o con sesión de la instalación principal se comporta igual que antes.
export function sql(): Db {
  return scoped(currentTenant);
}
