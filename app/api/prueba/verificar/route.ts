// Alta de prueba, paso 2: verifica el código del correo, crea la cuenta de prueba (su propio espacio, vacío)
// con el primer Administrador y abre la sesión. La prueba empieza aquí.
import { NextResponse } from "next/server";
import { mainDb } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { hashCode, hashPassword, missingTable, normEmail, passwordRules, startSession } from "@/lib/auth";
import { NOT_READY_MSG, clientIp, createTenant, emailOwner, overLimit, trialDays } from "@/lib/trials";

export const dynamic = "force-dynamic";
const BAD = "Código incorrecto o vencido. Pide uno nuevo.";

export async function POST(req: Request) {
  const b = await body(req);
  const email = normEmail(b.email), code = String(b.code ?? "").trim(), pw = String(b.password ?? "");
  const db = mainDb();
  let row;
  try {
    if (await overLimit("verificacion", clientIp(req), email)) return fail("Demasiados intentos desde esta conexión. Intenta de nuevo en una hora.", 429);
    row = (await db`select id, name, verified_at, code_hash, code_expires_at, code_attempts from trial_signups where email = ${email}`)[0];
  } catch (e) {
    if (missingTable(e)) return fail(NOT_READY_MSG, 503);
    throw e;
  }
  if (!row || row.verified_at || !row.code_hash || new Date(row.code_expires_at) < new Date() || row.code_attempts >= 5) return fail(BAD);
  if (row.code_hash !== hashCode(email, code)) {
    await db`update trial_signups set code_attempts = code_attempts + 1, updated_at = now() where id = ${row.id}`;
    return fail(BAD);
  }
  if (!passwordRules(pw).every((r) => r.ok)) return fail("La contraseña no cumple las reglas.");
  if (await emailOwner(email)) return fail("Ese correo ya tiene una cuenta en SEN. Inicia sesión con él.", 409);

  // Cuenta aislada: esquema prueba_<id> con las tablas de la app. createTenant es una sola transacción e idempotente.
  const schema = `prueba_${Number(row.id)}`;
  const uid = await createTenant(schema, { email, passwordHash: hashPassword(pw) });
  const days = await trialDays(db);
  const [claimed] = await db.transaction([
    db`update trial_signups set verified_at = now(), tenant_schema = ${schema}, trial_days = ${days}, trial_start = now(),
         trial_end = now() + make_interval(days => ${days}::int), code_hash = null, code_expires_at = null, updated_at = now()
       where id = ${row.id} and verified_at is null returning trial_end`,
    db`insert into account_directory (email, tenant_schema)
       select ${email}, ${schema} where exists (select 1 from trial_signups where id = ${row.id} and tenant_schema = ${schema})
       on conflict (email) do nothing`,
  ]);
  if (!claimed[0]) return fail("Esta alta ya se verificó. Inicia sesión con tu correo.", 409);
  await startSession({ uid, email, role: "Administrador", tenant: schema });
  return NextResponse.json({ ok: true, trialEnd: new Date(claimed[0].trial_end).toISOString() });
}
