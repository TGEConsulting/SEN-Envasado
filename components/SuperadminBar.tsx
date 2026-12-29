"use client";

import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";

export default function SuperadminBar({ email }: { email: string }) {
  const signOut = async () => { await fetch("/api/auth/signout", { method: "POST" }); window.location.href = "/"; };
  return (
    <header className="shell-head">
      <div className="shell-brand">
        <img src="/logo-color.png" alt="La Quinta" className="shell-logo" />
        <span className="shell-name">
          <span className="shell-name-sen">SEN</span>
          <span className="muted shell-name-sub">Panel maestro</span>
        </span>
        <span className="tag">Superadmin · {email}</span>
        <Link href="/app" className="btn btn-secondary btn-sm"><ArrowLeft size={16} aria-hidden="true" />Volver a la app</Link>
        <button className="btn btn-secondary btn-sm" onClick={signOut}><LogOut size={16} aria-hidden="true" />Salir</button>
      </div>
    </header>
  );
}
