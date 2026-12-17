"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";

// Aviso del resultado de guardar, firmar o importar.
// Las dos regiones ocultas siempre están en la página, así el lector de pantalla anuncia cada mensaje nuevo:
// los avisos de éxito con calma (status) y los errores de inmediato (alert).
export type Msg = { t: string; bad?: boolean } | null;

export default function Aviso({ msg }: { msg: Msg }) {
  return (
    <>
      {msg && <div className={"notice" + (msg.bad ? " notice-bad" : "")}>{msg.bad ? <TriangleAlert size={20} aria-hidden="true" /> : <CircleCheck size={20} aria-hidden="true" />}<span>{msg.t}</span></div>}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{msg && !msg.bad ? msg.t : ""}</div>
      <div className="sr-only" role="alert" aria-atomic="true">{msg?.bad ? msg.t : ""}</div>
    </>
  );
}
