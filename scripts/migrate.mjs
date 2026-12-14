// Aplica db/schema.sql (idempotente). Se ejecuta antes de cada build; sin DATABASE_URL se omite.
// Con un archivo como argumento aplica ese archivo (migraciones manuales en db/migrations), p. ej.:
//   node scripts/migrate.mjs db/migrations/2026-12-13_superadmin_paquetes.sql
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) { console.warn("[migrate] Sin DATABASE_URL: se omite la migración."); process.exit(0); }
const sql = neon(url);
const file = process.argv[2] ? new URL(process.argv[2], `file://${process.cwd()}/`) : new URL("../db/schema.sql", import.meta.url);
const statements = readFileSync(file, "utf8")
  .replace(/--[^\n]*/g, "") // comentarios, también al final de línea (el esquema no usa "--" dentro de cadenas)
  .split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
for (const s of statements) await sql.query(s);
console.log(`[migrate] ${file.pathname.split("/").pop()} aplicado (${statements.length} sentencias).`);
