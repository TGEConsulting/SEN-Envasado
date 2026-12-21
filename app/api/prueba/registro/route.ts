// Alta de prueba, paso 1: datos de contacto y envío del código que verifica el correo.
// Público (sin sesión). Protegido con límite de intentos por IP y por correo, espera de 60 s entre códigos,
// campo trampa para bots y correo único en toda la plataforma. Si el correo ya tiene cuenta, la respuesta es la misma
// que para uno nuevo (para no revelar quién usa SEN) y a ese correo le llega un aviso para iniciar sesión.
import { NextResponse } from "next/server";
import { mainDb } from "@/lib/db";
import { body, fail } from "@/lib/http";
import { hashCode, missingTable, newCode, normEmail, validEmail } from "@/lib/auth";
import { sendAlreadyRegistered, sendSignupCode, showDevCode } from "@/lib/mail";
import { NOT_READY_MSG, cleanText, clientIp, emailOwner, normPhone, overLimit, trialDays } from "@/lib/trials";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await body(req);
  // Campo trampa: una persona no lo ve ni lo llena. A un bot se le responde igual que a todos, sin crear nada.
  if (cleanText(b.sitio, 200)) return NextResponse.json({ ok: true });

  const name = cleanText(b.name, 120), company = cleanText(b.company, 160), email = normEmail(b.email), phone = normPhone(b.phone);
  if (name.length < 2) return fail("Escribe tu nombre.");
  if (company.length < 2) return fail("Escribe el nombre de tu empresa.");
  if (!validEmail(email)) return fail("Escribe un correo válido.");
  if (!phone) return fail("Escribe un teléfono de 10 dígitos, o con + y código de país.");

  const db = mainDb();
  const ip = clientIp(req);
  let row;
  try {
    if (await overLimit("registro", ip, email)) return fail("Demasiados intentos desde esta conexión. Intenta de nuevo en una hora.", 429);
    row = (await db`select id, verified_at, last_code_at from trial_signups where email = ${email}`)[0];
  } catch (e) {
    if (missingTable(e)) return fail(NOT_READY_MSG, 503);
    throw e;
  }
  const days = await trialDays(db);
  if (row?.verified_at || (await emailOwner(email))) {
    if (!(await overLimit("codigo", ip, email))) await sendAlreadyRegistered(email);
    return NextResponse.json({ ok: true, days });
  }
  if (row?.last_code_at && Date.now() - new Date(row.last_code_at).getTime() < 60_000)
    return fail("Ya te enviamos un código. Espera un minuto para pedir otro.", 429);
  if (await overLimit("codigo", ip, email)) return fail("Ya pediste varios códigos para este correo. Intenta de nuevo en una hora.", 429);

  const code = newCode();
  await db`insert into trial_signups (name, company, email, phone, code_hash, code_expires_at, code_attempts, codes_sent, last_code_at)
           values (${name}, ${company}, ${email}, ${phone}, ${hashCode(email, code)}, now() + interval '15 minutes', 0, 1, now())
           on conflict (email) do update set name = excluded.name, company = excluded.company, phone = excluded.phone,
             code_hash = excluded.code_hash, code_expires_at = excluded.code_expires_at, code_attempts = 0,
             codes_sent = trial_signups.codes_sent + 1, last_code_at = now(), updated_at = now()
           where trial_signups.verified_at is null`;
  const { sent } = await sendSignupCode(email, name, code, days);
  if (showDevCode(sent)) return NextResponse.json({ ok: true, days, devCode: code });
  if (!sent) return fail("No pudimos enviar el correo con tu código. Intenta de nuevo en unos minutos.", 502);
  return NextResponse.json({ ok: true, days });
}
