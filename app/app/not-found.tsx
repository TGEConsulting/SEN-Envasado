import Link from "next/link";

export default function SeccionNoEncontrada() {
  return (
    <div className="blueprint pad-28">
      <div className="kicker">Dirección no encontrada</div>
      <h2 className="title-28">Esta sección no existe</h2>
      <p className="muted m-0">Revisa el enlace o vuelve al inicio.</p>
      <p className="m-0 mt-16"><Link className="btn btn-secondary" href="/app">Ir al inicio</Link></p>
    </div>
  );
}
