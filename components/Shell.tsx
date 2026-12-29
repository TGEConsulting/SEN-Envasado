"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  MACHINE_TABS, ROLES, ROLE_LABEL, TAB_LABEL, dayChip,
  type Role, type TabId,
} from "@/lib/domain";
import { pathOf, tabOfPath } from "@/lib/rutas";
import {
  Building2, ChevronDown, ClipboardPen, CreditCard, Database, Factory, FileText, History, LayoutDashboard, LogOut,
  Presentation, Settings, Target, TrendingUp, Truck, Users as UsersIcon, type LucideIcon,
} from "lucide-react";
import Tablero, { type Mode } from "./Tablero";
import Detalle from "./Detalle";
import Users from "./Users";
import Captura from "./Captura";
import Datos from "./Datos";
import Configuracion from "./Configuracion";
import Bitacora from "./Bitacora";
import Reportes from "./Reportes";
import Focos from "./Focos";
import Tendencia from "./Tendencia";
import Suscripcion from "./Suscripcion";
import { Cargando } from "./Estados";

const ORDER = ["tablero", "focos", "tend", "env", "ent", "cap", "datos", "rep", "bit", "config", "users", "pago"] as const;
const GROUP: Record<string, number> = { tablero: 1, focos: 1, tend: 1, env: 2, ent: 2, cap: 3, datos: 3, rep: 3, bit: 3, config: 3, users: 3, pago: 4 };
const MODES: Mode[] = ["dia", "mes", "dash"];
const ICON: Record<string, LucideIcon> = {
  tablero: LayoutDashboard, focos: Target, tend: TrendingUp, env: Factory, ent: Truck, cap: ClipboardPen, datos: Database,
  rep: FileText, bit: History, config: Settings, users: UsersIcon, pago: CreditCard,
};

// allowed: pestañas que el servidor ya filtró por rol y por paquete (las rutas de la API vuelven a revisarlo).
// La pestaña sale de la dirección (/app/<sección>); el día y la vista del tablero van en ?dia= y ?vista=.
export default function Shell({ role, meId, allowed, superadmin, planName, canImport, demo = null, children }: {
  role: Role; meId: number; allowed: TabId[]; superadmin: boolean; planName: string | null; canImport: boolean;
  demo?: "prueba" | "lanzar" | null; children?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [days, setDays] = useState<string[]>([]);

  const urlTab = tabOfPath(pathname);
  const tab: TabId | undefined = urlTab && allowed.includes(urlTab) ? urlTab : allowed[0];
  const qDay = params.get("dia");
  const day = qDay && days.includes(qDay) ? qDay : days.length ? days[days.length - 1] : null;
  const qMode = params.get("vista") as Mode | null;
  const mode: Mode = qMode && MODES.includes(qMode) ? qMode : "dia";

  useEffect(() => {
    fetch("/api/days").then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) setDays(j.days); });
  }, []);

  // Dirección de una sección que el rol o el paquete no incluye → la primera permitida.
  // Enlaces viejos de Stripe (/app?pago=ok) → Suscripción.
  useEffect(() => {
    if (!urlTab) return; // dirección inexistente: la página muestra "no encontrada"
    if (params.has("pago") && urlTab !== "pago" && allowed.includes("pago")) {
      router.replace(`${pathOf("pago")}?${params.toString()}`);
    } else if (tab && urlTab !== tab) {
      router.replace(pathOf(tab));
    }
  }, [urlTab, tab, params, allowed, router]);

  // Conserva día y vista al pasar de una sección a otra.
  const keep = (() => {
    const q = new URLSearchParams();
    if (qDay) q.set("dia", qDay);
    if (mode !== "dia") q.set("vista", mode);
    const s = q.toString();
    return s ? `?${s}` : "";
  })();
  const href = (t: TabId) => pathOf(t) + keep;
  const setQuery = (k: string, v: string | null) => {
    const q = new URLSearchParams(params.toString());
    if (v == null) q.delete(k); else q.set(k, v);
    const s = q.toString();
    router.replace(pathname + (s ? `?${s}` : ""), { scroll: false });
  };
  const setDay = (d: string) => setQuery("dia", d);
  const setMode = (m: Mode) => setQuery("vista", m === "dia" ? null : m);
  const open = (t: TabId) => router.push(href(t));

  const signOut = async () => { await fetch("/api/auth/signout", { method: "POST" }); window.location.href = "/"; };

  const envAllowed = MACHINE_TABS.filter((t) => allowed.includes(t));
  const inEnv = !!tab && MACHINE_TABS.includes(tab);
  const prim = ORDER.filter((t) => (t === "env" ? envAllowed.length > 0 : allowed.includes(t as TabId)));
  const primHref = (t: string) => href(t === "env" ? (tab && envAllowed.includes(tab) ? tab : envAllowed[0]) : (t as TabId));
  const labelOf = (t: string) =>
    t === "env" ? "Envasado" : t === "datos" && role === "Supervisor" ? "Entregas" : TAB_LABEL[t as TabId];
  const DETAIL = ["ent", ...MACHINE_TABS] as TabId[];
  const isDetail = !!tab && DETAIL.includes(tab);
  const showDays = !!urlTab && ((tab === "tablero" && mode === "dia") || isDetail || tab === "rep" || tab === "focos" || tab === "tend");
  const loading = <Cargando tarjetas={3} />;

  return (
    <div className="shell">
      {demo === "prueba" && (
        <div className="demo-bar" role="region" aria-label="Empresa de prueba">
          <span className="demo-bar-title"><Presentation size={16} aria-hidden="true" />Empresa de prueba · datos ficticios</span>
          <span className="demo-bar-roles" role="group" aria-label="Ver como">
            <span className="demo-bar-label">Ver como</span>
            {(Object.keys(ROLES) as Role[]).map((r) => (
              <a key={r} href={`/api/demo/switch?rol=${encodeURIComponent(r)}`} className="demo-role" aria-current={r === role ? "true" : undefined}>{r}</a>
            ))}
          </span>
        </div>
      )}
      <div className="blueprint shell-frame">
        <div className="stripe shell-stripe" />

        <header className="shell-head">
          <div className="shell-brand">
            <img src="/logo-color.png" alt="La Quinta" className="shell-logo" />
            <span className="shell-name">
              <span className="shell-name-sen">SEN</span>
              <span className="muted shell-name-sub">Sistema de Envasado</span>
            </span>
            <span className="tag">{superadmin ? "Superadmin · plataforma" : ROLE_LABEL[role]}</span>
            {planName && <span className="tag tag-plan">Paquete {planName}</span>}
            {superadmin && !demo && (
              <Link href="/superadmin" className="btn btn-secondary btn-sm"><Building2 size={16} aria-hidden="true" />Panel maestro</Link>
            )}
            {demo === "lanzar" && (
              <details className="demo-menu">
                <summary className="btn btn-secondary btn-sm"><Presentation size={16} aria-hidden="true" />Empresa de prueba<ChevronDown size={14} aria-hidden="true" /></summary>
                <div className="demo-menu-list">
                  <span className="demo-menu-hint">Abre otra pestaña con datos ficticios, como…</span>
                  {(Object.keys(ROLES) as Role[]).map((r) => (
                    <a key={r} href={`/api/demo/launch?rol=${encodeURIComponent(r)}`} target="_blank" rel="noopener" className="demo-menu-item">{ROLE_LABEL[r]}</a>
                  ))}
                </div>
              </details>
            )}
            <button className="btn btn-secondary btn-sm" onClick={signOut}><LogOut size={16} aria-hidden="true" />Salir</button>
          </div>
          {showDays && (
            <div className="day-chips" role="group" aria-label="Día">
              {days.map((d) => (
                <button key={d} className="day-chip" onClick={() => setDay(d)} aria-pressed={d === day}>
                  {dayChip(d)}
                </button>
              ))}
            </div>
          )}
        </header>

        <nav aria-label="Secciones" className="shell-nav">
          {prim.map((t, i) => {
            const active = !!urlTab && (t === "env" ? inEnv : t === tab);
            const newGroup = i > 0 && GROUP[t] !== GROUP[prim[i - 1]];
            const Icon = ICON[t];
            return (
              <Link key={t} href={primHref(t)} aria-current={active ? "page" : undefined}
                className={"nav-tab" + (newGroup ? " nav-tab-group" : "")}>
                {Icon && <Icon size={16} aria-hidden="true" />}{labelOf(t)}
              </Link>
            );
          })}
        </nav>

        {inEnv && envAllowed.length > 1 && (
          <nav aria-label="Máquina" className="machine-bar">
            <span className="machine-bar-label">Máquina</span>
            {envAllowed.map((t) => (
              <Link key={t} href={href(t)} aria-current={t === tab ? "page" : undefined} className="machine-pill">
                {TAB_LABEL[t]}
              </Link>
            ))}
          </nav>
        )}

        <main className="shell-main">
          {!urlTab ? (
            children
          ) : !tab ? (
            <div className="blueprint pad-28">
              <h2 className="title-28">Sin secciones disponibles</h2>
              <p className="muted m-0">El paquete contratado no incluye las secciones de tu rol. Habla con tu administrador.</p>
            </div>
          ) : tab === "tablero" ? (
            day ? <Tablero day={day} mode={mode} onMode={setMode} canOpen={(t) => allowed.includes(t)} onOpen={open} /> : loading
          ) : isDetail ? (
            day ? <Detalle key={tab} tab={tab} day={day} /> : loading
          ) : tab === "cap" ? (
            <Captura role={role} />
          ) : tab === "datos" ? (
            <Datos role={role} canImport={canImport} />
          ) : tab === "config" ? (
            <Configuracion />
          ) : tab === "focos" ? (
            day ? <Focos day={day} /> : loading
          ) : tab === "tend" ? (
            day ? <Tendencia day={day} /> : loading
          ) : tab === "rep" ? (
            day ? <Reportes day={day} /> : loading
          ) : tab === "bit" ? (
            <Bitacora />
          ) : tab === "users" ? (
            <Users meId={meId} superadmin={superadmin} />
          ) : tab === "pago" ? (
            <Suscripcion />
          ) : (
            <div className="blueprint pad-28">
              <div className="kicker">Pendiente</div>
              <h2 className="title-28">{labelOf(tab)}</h2>
              <p className="muted m-0">Esta sección del diseño aún no está implementada.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
