"use client";

// Estados de pantalla de TGE UI (MANUAL.md §7) con el CSS propio de SEN:
// cargando con esqueleto, vacío con qué hacer y error con botón para reintentar.
import { Inbox, RotateCw, TriangleAlert } from "lucide-react";

/** Esqueleto con la forma del contenido mientras carga; el lector de pantalla oye la etiqueta. */
export function Cargando({ etiqueta = "Cargando información", filas = 4, tarjetas = 0 }: { etiqueta?: string; filas?: number; tarjetas?: number }) {
  return (
    <div role="status" aria-live="polite" className="estado-cargando">
      <span className="sr-only">{etiqueta}</span>
      <div aria-hidden="true" className="skeleton skeleton-title" />
      {tarjetas > 0 && (
        <div aria-hidden="true" className="kpi-grid">
          {Array.from({ length: tarjetas }, (_, i) => <div key={i} className="skeleton skeleton-card" />)}
        </div>
      )}
      {Array.from({ length: filas }, (_, i) => <div key={i} aria-hidden="true" className="skeleton skeleton-row" />)}
    </div>
  );
}

/** Pantalla vacía: qué es y cómo empezar. */
export function Vacio({ titulo, descripcion, accion }: { titulo: string; descripcion?: string; accion?: React.ReactNode }) {
  return (
    <div className="estado-vacio">
      <Inbox size={40} aria-hidden="true" className="estado-icono" />
      <h3 className="estado-titulo">{titulo}</h3>
      {descripcion && <p className="muted m-0 text-14">{descripcion}</p>}
      {accion}
    </div>
  );
}

/** Error en palabras simples con botón para reintentar. */
export function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="estado-error">
      <TriangleAlert size={32} aria-hidden="true" />
      <p className="m-0 fw-600">{mensaje}</p>
      {onReintentar && (
        <button type="button" className="btn btn-secondary" onClick={onReintentar}>
          <RotateCw size={16} aria-hidden="true" />Reintentar
        </button>
      )}
    </div>
  );
}
