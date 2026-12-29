"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Dot } from "lucide-react";

type Mode = "signin" | "activate" | "forgot";
type Step = "email" | "code" | "pass";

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

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [code, setCode] = useState("");
  const [role, setRole] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const go = () => { window.location.href = "/app"; };
  const run = async (fn: () => Promise<void>) => { setErr(""); setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const switchMode = (m: Mode) => { setMode(m); setStep("email"); setErr(""); setPw(""); setPw2(""); setCode(""); };

  const signin = () => run(async () => {
    const r = await post("/api/auth/signin", { email, password: pw });
    r.ok ? go() : setErr(r.j.error ?? "No se pudo ingresar.");
  });
  const sendCode = () => run(async () => {
    const r = await post("/api/auth/request-code", { email });
    if (!r.ok) return setErr(r.j.error ?? "No se pudo enviar el código.");
    setDevCode(r.j.devCode); setCode(""); setStep("code");
  });
  const checkCode = () => run(async () => {
    const r = await post("/api/auth/verify-code", { email, code });
    if (!r.ok) return setErr(r.j.error ?? "Código incorrecto.");
    setRole(r.j.role); setStep("pass");
  });
  const create = () => run(async () => {
    if (pw !== pw2) return setErr("Las contraseñas no coinciden.");
    const r = await post("/api/auth/activate", { email, code, password: pw });
    r.ok ? go() : setErr(r.j.error ?? "No se pudo crear la cuenta.");
  });

  const sendReset = () => run(async () => {
    const r = await post("/api/auth/forgot", { email });
    if (!r.ok) return setErr(r.j.error ?? "No se pudo enviar el código.");
    setDevCode(r.j.devCode); setCode(""); setPw(""); setPw2(""); setStep("code");
  });
  const reset = () => run(async () => {
    if (pw !== pw2) return setErr("Las contraseñas no coinciden.");
    const r = await post("/api/auth/reset", { email, code, password: pw });
    r.ok ? go() : setErr(r.j.error ?? "No se pudo restablecer la contraseña.");
  });

  const Err = () => err ? <div role="alert" className="p-12 text-14 bg-danger-soft c-danger rounded-10">{err}</div> : null;
  const tabBtn = (m: Mode, text: string) => (
    <button type="button" onClick={() => switchMode(m)} aria-pressed={mode === m}
      className="toggle-solid toggle-flat flex-1 text-15 fw-600 p-12-8">{text}</button>
  );

  return (
    <div className="min-h-100vh p-16-16-48">
      <div className="blueprint max-w-1280 m-0-auto overflow-hidden rounded-18">
        <div className="stripe" />
        <header className="flex items-center justify-between gap-12 p-28">
          <img src="/logo-color.png" alt="La Quinta" className="h-56 w-auto" />
          <Link className="btn btn-secondary" href="/">Volver</Link>
        </header>
        <div className="flex justify-center p-0-28-40">
          <form onSubmit={(e) => e.preventDefault()} className="w-440 max-w-full flex flex-col gap-18">
            <div className="flex border-2-primary rounded-12 overflow-hidden">
              {tabBtn("signin", "Iniciar sesión")}{tabBtn("activate", "Activar invitación")}
            </div>

            {mode === "signin" && (<>
              <h1 className="login-title">Ingresar a SEN</h1>
              <div className="flex flex-col gap-6">
                <label htmlFor="em" className="label-strong-14">Correo electrónico</label>
                <input id="em" className="input" type="email" autoComplete="username" placeholder="nombre@laquinta.mx" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="flex flex-col gap-6">
                <label htmlFor="pw" className="label-strong-14">Contraseña</label>
                <input id="pw" className="input" type="password" autoComplete="current-password" placeholder="Tu contraseña" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy} onClick={signin} type="submit">Entrar</button>
              <div className="muted text-14">
                <a href="#" onClick={(e) => { e.preventDefault(); switchMode("forgot"); }} className="fw-600">Olvidé mi contraseña</a>
              </div>
              <div className="muted text-14">
                ¿Recibiste una invitación y aún no tienes contraseña?{" "}
                <a href="#" onClick={(e) => { e.preventDefault(); switchMode("activate"); }} className="fw-600">Activa tu cuenta</a>
              </div>
            </>)}

            {mode === "activate" && step === "email" && (<>
              <h1 className="login-title">Activa tu cuenta</h1>
              <p className="m-0">Escribe el correo al que llegó tu invitación. Te enviaremos un código de 6 dígitos.</p>
              <div className="flex flex-col gap-6">
                <label htmlFor="em2" className="label-strong-14">Correo electrónico</label>
                <input id="em2" className="input" type="email" placeholder="nombre@laquinta.mx" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy} onClick={sendCode} type="submit">Enviar código</button>
            </>)}

            {mode === "activate" && step === "code" && (<>
              <h1 className="login-title">Escribe tu código</h1>
              <p className="m-0">Si <strong>{email}</strong> tiene una invitación, enviamos un código. Vale por 15 minutos.</p>
              {devCode && (
                <div className="border-2-dashed-text-subtle rounded-14 p-14 bg-primary-soft">
                  <div className="muted text-12 fw-600">Solo desarrollo local: correo no configurado</div>
                  <div className="font-heading fw-700 text-34 tracking-2em c-primary">{devCode}</div>
                </div>
              )}
              <div className="flex flex-col gap-6">
                <label htmlFor="cd" className="label-strong-14">Código de invitación</label>
                <input id="cd" className="input text-24 tracking-3em text-center" inputMode="numeric" maxLength={6} placeholder="000000" autoComplete="one-time-code"
 value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy || code.length !== 6} onClick={checkCode} type="submit">Verificar código</button>
              <div className="flex flex-wrap gap-10">
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={sendCode}>Reenviar código</button>
                <button type="button" className="btn btn-secondary" onClick={() => { setStep("email"); setErr(""); }}>Usar otro correo</button>
              </div>
            </>)}

            {mode === "activate" && step === "pass" && (<>
              <h1 className="login-title">Crea tu contraseña</h1>
              <p className="m-0">Con ella entrarás a SEN como <strong>{role}</strong>.</p>
              <div className="flex flex-col gap-6">
                <label htmlFor="n1" className="label-strong-14">Contraseña nueva</label>
                <input id="n1" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <div className="flex flex-col gap-6">
                <label htmlFor="n2" className="label-strong-14">Repite la contraseña</label>
                <input id="n2" className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
              </div>
              <div className="flex flex-col gap-4">
                {rules(pw).map((r) => (
                  <div key={r.t} className={r.ok ? "text-14 c-success flex items-center" : "text-14 c-text-muted flex items-center"}>
                    {r.ok ? <Check size={16} aria-hidden="true" className="mr-4" /> : <Dot size={16} aria-hidden="true" className="mr-4" />}{r.t}<span className="sr-only">{r.ok ? " (cumple)" : " (falta)"}</span>
                  </div>
                ))}
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy} onClick={create} type="submit">Crear cuenta y entrar</button>
            </>)}
            {mode === "forgot" && step === "email" && (<>
              <h1 className="login-title">Restablece tu contraseña</h1>
              <p className="m-0">Escribe tu correo. Te enviaremos un código de 6 dígitos.</p>
              <div className="flex flex-col gap-6">
                <label htmlFor="em3" className="label-strong-14">Correo electrónico</label>
                <input id="em3" className="input" type="email" autoComplete="username" placeholder="nombre@laquinta.mx" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy} onClick={sendReset} type="submit">Enviar código</button>
              <div className="muted text-14"><a href="#" onClick={(e) => { e.preventDefault(); switchMode("signin"); }} className="fw-600">Volver a iniciar sesión</a></div>
            </>)}

            {mode === "forgot" && step !== "email" && (<>
              <h1 className="login-title">Elige una contraseña nueva</h1>
              <p className="m-0">Si <strong>{email}</strong> tiene cuenta, enviamos un código. Vale por 15 minutos.</p>
              {devCode && (
                <div className="border-2-dashed-text-subtle rounded-14 p-14 bg-primary-soft">
                  <div className="muted text-12 fw-600">Solo desarrollo local: correo no configurado</div>
                  <div className="font-heading fw-700 text-34 tracking-2em c-primary">{devCode}</div>
                </div>
              )}
              <div className="flex flex-col gap-6">
                <label htmlFor="cd2" className="label-strong-14">Código</label>
                <input id="cd2" className="input text-24 tracking-3em text-center" inputMode="numeric" maxLength={6} placeholder="000000" autoComplete="one-time-code"
 value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              </div>
              <div className="flex flex-col gap-6">
                <label htmlFor="r1" className="label-strong-14">Contraseña nueva</label>
                <input id="r1" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <div className="flex flex-col gap-6">
                <label htmlFor="r2" className="label-strong-14">Repite la contraseña</label>
                <input id="r2" className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
              </div>
              <div className="flex flex-col gap-4">
                {rules(pw).map((r) => (
                  <div key={r.t} className={r.ok ? "text-14 c-success flex items-center" : "text-14 c-text-muted flex items-center"}>
                    {r.ok ? <Check size={16} aria-hidden="true" className="mr-4" /> : <Dot size={16} aria-hidden="true" className="mr-4" />}{r.t}<span className="sr-only">{r.ok ? " (cumple)" : " (falta)"}</span>
                  </div>
                ))}
              </div>
              <Err />
              <button className="btn btn-primary w-full" disabled={busy || code.length !== 6} onClick={reset} type="submit">Guardar y entrar</button>
              <div className="flex flex-wrap gap-10">
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={sendReset}>Reenviar código</button>
                <button type="button" className="btn btn-secondary" onClick={() => { setStep("email"); setErr(""); }}>Usar otro correo</button>
              </div>
            </>)}
          </form>
        </div>
      </div>
    </div>
  );
}
