import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./tge-tokens.css";
import "./globals.css";
import "./utilidades.css";

// Letra de TGE UI. next/font la sirve desde la propia app (sin pedirla a Google en cada visita).
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "SEN · Sistema de Envasado",
  description: "Captura, programa y tablero del envasado de La Quinta.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// data-theme="light": SEN aún no tiene modo oscuro, así que se queda en claro aunque el equipo use tema oscuro.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-theme="light" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
