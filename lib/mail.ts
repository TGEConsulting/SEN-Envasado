// Envío de correo con Resend. Sin RESEND_API_KEY no se envía nada (solo desarrollo).
export async function sendActivationCode(to: string, role: string, code: string): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) {
    console.warn(`[mail] RESEND_API_KEY/MAIL_FROM sin configurar; no se envió el código a ${to}.`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to, subject: `Te invitaron a SEN · Rol: ${role}`,
      text: `Tu código de invitación a SEN es ${code}. Vale por 15 minutos.\nRol asignado: ${role}.`,
    }),
  });
  if (!res.ok) console.error("[mail] Resend respondió", res.status);
  return { sent: res.ok };
}

// Código para verificar el correo de un alta de prueba. Mismo proveedor (Resend) y remitente (MAIL_FROM).
export async function sendSignupCode(to: string, name: string, code: string, days: number): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) {
    console.warn(`[mail] RESEND_API_KEY/MAIL_FROM sin configurar; no se envió el código de alta a ${to}.`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to, subject: `Tu código para probar SEN: ${code}`,
      text: `Hola, ${name}.\n\nTu código para verificar tu correo en SEN es ${code}. Vale por 15 minutos.\n` +
        `Al verificarlo empieza tu prueba de ${days} días.\n\nSi no pediste esta cuenta, ignora este correo.`,
    }),
  });
  if (!res.ok) console.error("[mail] Resend respondió", res.status);
  return { sent: res.ok };
}

// Alguien pidió una prueba con un correo que ya tiene cuenta: se le avisa a ese correo, sin crear nada.
export async function sendAlreadyRegistered(to: string): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return { sent: false };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to, subject: "Ya tienes una cuenta en SEN",
      text: "Alguien pidió una cuenta de prueba de SEN con este correo, pero ya tiene una cuenta.\n" +
        "Para entrar, inicia sesión con tu correo y tu contraseña. Si no fuiste tú, ignora este correo.",
    }),
  });
  if (!res.ok) console.error("[mail] Resend respondió", res.status);
  return { sent: res.ok };
}

// El código se muestra en pantalla solo fuera de producción y cuando no hay correo configurado (local o vista previa).
export const showDevCode = (sent: boolean) =>
  !sent && (process.env.VERCEL_ENV ? process.env.VERCEL_ENV !== "production" : process.env.NODE_ENV !== "production");
