import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TAB_LABEL } from "@/lib/domain";
import { tabOfSegments } from "@/lib/rutas";

// La pantalla la dibuja Shell (en el layout) según la dirección; aquí solo se valida la sección y se pone el título.
type Props = { params: Promise<{ seccion?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tab = tabOfSegments((await params).seccion);
  return { title: tab ? `SEN · ${TAB_LABEL[tab]}` : "SEN · Sección no encontrada" };
}

export default async function SeccionPage({ params }: Props) {
  if (!tabOfSegments((await params).seccion)) notFound();
  return null;
}
