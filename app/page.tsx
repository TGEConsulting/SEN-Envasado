import Link from "next/link";
import { pct, sem } from "@/lib/domain";

const FEATURES = [
  ["Captura por máquina", "Tecnovac, Multivac, Termo MK, Embolsado y Polar, con cálculo automático y validaciones."],
  ["Programas y entregas", "El planeador carga el programa de empaque y de entregas de cada día."],
  ["Tablero con semáforo", "Cumplimiento, rendimiento, desecho y retraso por batch, por proceso."],
  ["Bitácora de cambios", "Cada cambio a programas y horarios queda con usuario, fecha y motivo."],
];
const SAMPLE = ([["Multivac", 1.033], ["Tecnovac", 0.972], ["Entregas PT", 0.891]] as const).map(
  ([n, v]) => [n, pct(v), sem(v).l, sem(v).c] as const,
);

export default function Landing() {
  return (
    <div className="min-h-100vh p-16-16-48">
      <div className="blueprint max-w-1280 m-0-auto overflow-hidden rounded-18">
        <div className="stripe" />
        <header className="flex flex-wrap items-center justify-between gap-12 p-28">
          <div className="flex items-center gap-14">
            <img src="/logo-color.png" alt="La Quinta" className="h-56 w-auto" />
            <span className="font-heading fw-800 text-30 c-primary">SEN</span>
          </div>
          <div className="flex gap-10 flex-wrap">
            <Link className="btn btn-secondary" href="/planes">Paquetes y precios</Link>
            <Link className="btn btn-primary" href="/login">Ingresar</Link>
          </div>
        </header>

        <section className="grid cols-fit-320 gap-28 items-center p-0-28-28">
          <div className="flex flex-col gap-16">
            <div className="text-13 fw-600 c-primary">Sistema de Envasado · La Quinta</div>
            <h1 className="m-0 text-52 lh-1_05 c-primary text-pretty">
              El envasado del día, claro desde la primera hora
            </h1>
            <p className="m-0 text-17 c-text max-w-520">
              Captura el empaque de cada máquina, compáralo con el programa y entérate al momento de lo que se está quedando atrás.
            </p>
            <div><Link className="btn btn-primary" href="/login">Ingresar con mi correo</Link></div>
            <div className="muted text-13">¿Aún no usas SEN? <Link href="/prueba" className="fw-600">Pruébalo gratis</Link> con tu correo.</div>
          </div>
          <div className="border-2-primary rounded-16 p-16 bg-primary-soft flex flex-col gap-12">
            <div className="font-heading fw-700 text-18 c-primary">Jornada vie 16/oct</div>
            <div className="grid cols-fit-130 gap-10">
              {SAMPLE.map(([n, v, l, c]) => (
                <div key={n} className="border-2-text-subtle rounded-14 p-14 bg-surface">
                  <div className="text-12 fw-600 c-primary">{n}</div>
                  <div className="font-heading fw-700 text-36 lh-1_1">{v}</div>
                  <div className="muted flex items-center gap-6 text-12">
                    <span className="dot w-10 h-10" style={{ background: c }} />{l}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="p-0-28-28 flex flex-col gap-14">
          <h2 className="text-24 c-primary m-0">Qué hace SEN</h2>
          <div className="grid cols-fit-220 gap-14">
            {FEATURES.map(([t, d]) => (
              <div key={t} className="border-2-border rounded-14 p-18 flex flex-col gap-6">
                <div className="font-heading fw-700 text-19 c-primary">{t}</div>
                <div className="text-15 c-text">{d}</div>
              </div>
            ))}
          </div>
        </section>

        <footer className="p-12-28 bg-primary c-on-primary text-13 flex flex-wrap justify-between gap-8-16">
          <span>La Quinta · Sistema de Envasado · Acceso por invitación</span>
          <a href="https://tgeconsulting.mx/" target="_blank" rel="noopener" className="c-on-primary fw-600">TGE Consulting</a>
        </footer>
      </div>
    </div>
  );
}
