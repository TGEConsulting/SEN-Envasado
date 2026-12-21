// Aplica db/schema.sql (idempotente). Se ejecuta antes de cada build; sin DATABASE_URL se omite.
// Con un archivo como argumento aplica ese archivo (migraciones manuales en db/migrations), p. ej.:
//   node scripts/migrate.mjs db/migrations/2026-12-13_superadmin_paquetes.sql
// Sin argumento, después de la instalación principal pone al día cada cuenta de prueba (esquema prueba_<id>)
// con db/schema.sql y db/tenant.sql, para que ninguna se quede con tablas viejas.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) { console.warn("[migrate] Sin DATABASE_URL: se omite la migración."); process.exit(0); }
const sql = neon(url);
const split = (text) => text
  .replace(/--[^\n]*/g, "") // comentarios, también al final de línea (el esquema no usa "--" dentro de cadenas)
  .split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
const file = process.argv[2] ? new URL(process.argv[2], `file://${process.cwd()}/`) : new URL("../db/schema.sql", import.meta.url);
const statements = split(readFileSync(file, "utf8"));
for (const s of statements) await sql.query(s);
console.log(`[migrate] ${file.pathname.split("/").pop()} aplicado (${statements.length} sentencias).`);

if (!process.argv[2]) {
  const ready = (await sql`select to_regclass('public.trial_signups') is not null as ok`)[0]?.ok;
  if (ready) {
    // Mismas sentencias que al crear una cuenta (lib/trials.ts): sin los artículos de ejemplo del cliente principal.
    const tenantStmts = [
      ...statements.filter((s) => !/^insert\s+into\s+articles\b/i.test(s)),
      ...split(readFileSync(new URL("../db/tenant.sql", import.meta.url), "utf8")),
    ];
    const tenants = (await sql`select tenant_schema from trial_signups where tenant_schema is not null order by id`)
      .map((r) => r.tenant_schema).filter((t) => /^prueba_[1-9][0-9]{0,9}$/.test(t));
    // Cada cuenta en su propia transacción. Si una falla se avisa en el log y se sigue: una cuenta de prueba
    // dañada no debe impedir publicar la instalación principal.
    let ok = 0;
    for (const t of tenants) {
      try {
        await sql.transaction([sql`select set_config('search_path', ${t}, true)`, ...tenantStmts.map((s) => sql.query(s))]);
        ok++;
      } catch (e) {
        console.error(`[migrate] No se pudo poner al día la cuenta de prueba ${t}:`, e?.message ?? e);
      }
    }
    if (tenants.length) console.log(`[migrate] ${ok} de ${tenants.length} cuentas de prueba al día.`);
  }
}
