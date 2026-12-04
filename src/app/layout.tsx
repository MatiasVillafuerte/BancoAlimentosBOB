import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import "./tema.css";
import "./marca.css";
import "./identidad.css";

// Dos tipos de letra: Bricolage Grotesque para títulos y texto, IBM Plex Mono para códigos y cifras.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-titulos", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Banco de Alimentos de Bolivia", template: "%s · BAB" },
  description: "Sistema académico de expedientes y trazabilidad de donaciones."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={`${bricolage.variable} ${plexMono.variable}`}><body>{children}</body></html>;
}
