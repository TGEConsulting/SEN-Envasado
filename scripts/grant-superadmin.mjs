// Da (o quita) el rol de superadmin de la plataforma. Es la única forma de otorgarlo: ninguna pantalla ni API lo hace.
//   DATABASE_URL=... node scripts/grant-superadmin.mjs correo@dominio          → otorga
//   DATABASE_URL=... node scripts/grant-superadmin.mjs correo@dominio --quitar → retira
// Si el correo no existe se registra como invitación de Administrador; la persona activa su cuenta en «Activar invitación».
// Requiere haber aplicado db/migrations/2026-12-13_superadmin_paquetes.sql.
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
const email = String(process.argv[2] ?? "").trim().toLowerCase();
const remove = process.argv.includes("--quitar");
if (!url) { console.error("Falta DATABASE_URL."); process.exit(1); }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error("Uso: node scripts/grant-superadmin.mjs correo@dominio [--quitar]"); process.exit(1); }

const sql = neon(url);
if (remove) {
  const r = await sql`delete from superadmins where user_id = (select id from users where email = ${email}) returning user_id`;
  console.log(r[0] ? `Superadmin retirado: ${email}` : `${email} no era superadmin.`);
  process.exit(0);
}
await sql`insert into users (email, role) values (${email}, 'Administrador') on conflict (email) do nothing`;
const u = await sql`select id, status from users where email = ${email}`;
await sql`insert into superadmins (user_id, note) values (${u[0].id}, 'Alta por script') on conflict (user_id) do nothing`;
console.log(`Superadmin: ${email} (${u[0].status === "activo" ? "cuenta activa" : "debe activar su invitación"}).`);
