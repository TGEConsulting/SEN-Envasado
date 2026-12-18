"use client";

// Cuenta de prueba vencida para un usuario que no es Administrador: no ve ninguna sección hasta que se contrate un paquete.
import s from "./prueba.module.css";

export default function PruebaVencida() {
  const signOut = async () => { await fetch("/api/auth/signout", { method: "POST" }); window.location.href = "/"; };
  return (
    <div className={s.page}>
      <div className={s.card}>
        <div className={s.band} />
        <div className={s.grid}>
          <div className={s.form}>
            <h1 className={s.h1}>La prueba de SEN terminó</h1>
            <p className={s.lead}>Para seguir, el Administrador de tu cuenta puede contratar un paquete desde Suscripción.</p>
            <div><button className={`${s.btn} ${s.secondary}`} onClick={signOut}>Cerrar sesión</button></div>
          </div>
        </div>
      </div>
    </div>
  );
}
