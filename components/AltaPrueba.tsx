"use client";

// Alta de prueba por cuenta propia: 1) datos de contacto, 2) código del correo y contraseña. Al terminar entra a SEN.
import Link from "next/link";
import { useState } from "react";
import s from "./prueba.module.css";

async function post(url: string, data: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok, j };
}
const rules = (pw: string) => [
  { ok: pw.length >= 8, t: "Al menos 8 caracteres" },
  { ok: /[A-Za-z]/.test(pw), t: "Una letra" },
  { ok: /\d/.test(pw), t: "Un número" },
];

export default function AltaPrueba({ days }: { days: number }) {
  const [step, setStep] = useState<"datos" | "codigo">("datos");
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", sitio: "" });
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const run = async (fn: () => Promise<void>) => { setMsg(null); setBusy(true); try { await fn(); } finally { setBusy(false); } };

  const sendCode = () => run(async () => {
    const r = await post("/api/prueba/registro", f);
    if (!r.ok) return setMsg({ t: r.j.error ?? "No se pudo registrar.", bad: true });
    setDevCode(r.j.devCode); setCode(""); setStep("codigo");
    setMsg({ t: `Enviamos un código de 6 dígitos a ${f.email}; vale por 15 minutos. Si ese correo ya tenía cuenta, te llega un aviso para iniciar sesión.` });
  });
  const verify = () => run(async () => {
    if (pw !== pw2) return setMsg({ t: "Las contraseñas no coinciden.", bad: true });
    const r = await post("/api/prueba/verificar", { email: f.email, code, password: pw });
    if (!r.ok) return setMsg({ t: r.j.error ?? "No se pudo verificar.", bad: true });
    window.location.href = "/app";
  });

  return (
    <div className={s.page}>
      <div className={s.card}>
        <div className={s.band} />
        <header className={s.header}>
          <Link href="/" className={s.brand}>SEN</Link>
          <div className={s.row}>
            <Link className={`${s.btn} ${s.secondary}`} href="/planes">Paquetes y precios</Link>
            <Link className={`${s.btn} ${s.secondary}`} href="/login">Ya tengo cuenta</Link>
          </div>
        </header>
        <div className={s.grid}>
          <div>
            <div className={s.kicker}>Sistema de Envasado</div>
            <h1 className={s.h1}>Prueba SEN gratis {days} días</h1>
            <p className={s.lead}>Crea tu cuenta con tu correo. Empiezas con un espacio vacío, solo para tu empresa.</p>
            <ul className={s.list}>
              <li>Todos los módulos encendidos durante la prueba.</li>
              <li>Sin tarjeta: al terminar eliges un paquete si quieres seguir.</li>
              <li>Puedes invitar a tu equipo desde Usuarios.</li>
            </ul>
          </div>

          <form className={s.form} onSubmit={(e) => { e.preventDefault(); if (step === "datos") sendCode(); else verify(); }} noValidate>
            {step === "datos" ? (<>
              <div className={s.field}>
                <label htmlFor="pr-name" className={s.label}>Nombre<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-name" className={s.input} required autoComplete="name" maxLength={120} value={f.name} onChange={set("name")} />
              </div>
              <div className={s.field}>
                <label htmlFor="pr-company" className={s.label}>Empresa<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-company" className={s.input} required autoComplete="organization" maxLength={160} value={f.company} onChange={set("company")} />
              </div>
              <div className={s.field}>
                <label htmlFor="pr-email" className={s.label}>Correo de trabajo<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-email" className={s.input} type="email" required autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} />
                <span className={s.hint}>Te enviaremos un código para verificarlo.</span>
              </div>
              <div className={s.field}>
                <label htmlFor="pr-phone" className={s.label}>Teléfono<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-phone" className={s.input} type="tel" required autoComplete="tel" inputMode="tel" maxLength={20} value={f.phone} onChange={set("phone")} />
                <span className={s.hint}>10 dígitos, o con + y código de país.</span>
              </div>
              <div className={s.trap} aria-hidden>
                <label htmlFor="pr-sitio">No llenar</label>
                <input id="pr-sitio" tabIndex={-1} autoComplete="off" value={f.sitio} onChange={set("sitio")} />
              </div>
              {msg && <div role={msg.bad ? "alert" : "status"} className={`${s.alert} ${msg.bad ? s.bad : s.ok}`}>{msg.t}</div>}
              <button type="submit" className={`${s.btn} ${s.primary} ${s.full}`} disabled={busy}>Enviar código</button>
              <span className={s.muted}>Todos los campos son obligatorios.</span>
            </>) : (<>
              {msg && <div role={msg.bad ? "alert" : "status"} className={`${s.alert} ${msg.bad ? s.bad : s.ok}`}>{msg.t}</div>}
              {devCode && (
                <div className={s.dev}>
                  <div className={s.hint}>Solo pruebas: el correo no está configurado aquí</div>
                  <div className={s.devCode}>{devCode}</div>
                </div>
              )}
              <div className={s.field}>
                <label htmlFor="pr-code" className={s.label}>Código del correo<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-code" className={`${s.input} ${s.code}`} inputMode="numeric" maxLength={6} autoComplete="one-time-code"
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              </div>
              <div className={s.field}>
                <label htmlFor="pr-pw" className={s.label}>Crea tu contraseña<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-pw" className={s.input} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <div className={s.field}>
                <label htmlFor="pr-pw2" className={s.label}>Repite la contraseña<span className={s.req} aria-hidden>*</span></label>
                <input id="pr-pw2" className={s.input} type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
              </div>
              <div className={s.rules}>
                {rules(pw).map((r) => <div key={r.t} className={r.ok ? s.ruleOk : undefined}>{r.ok ? "✓" : "•"} {r.t}</div>)}
              </div>
              <button type="submit" className={`${s.btn} ${s.primary} ${s.full}`} disabled={busy || code.length !== 6}>Verificar y empezar mi prueba</button>
              <div className={s.row}>
                <button type="button" className={`${s.btn} ${s.secondary}`} disabled={busy} onClick={sendCode}>Reenviar código</button>
                <button type="button" className={`${s.btn} ${s.secondary}`} onClick={() => { setStep("datos"); setMsg(null); }}>Corregir mis datos</button>
              </div>
            </>)}
          </form>
        </div>
      </div>
    </div>
  );
}
