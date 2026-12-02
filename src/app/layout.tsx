import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Serif_Display, Onest, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./tema.css";
import "./marca.css";

const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-dm-serif", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-titulos", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-texto", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Banco de Alimentos de Bolivia", template: "%s · BAB" },
  description: "Sistema académico de expedientes y trazabilidad de donaciones."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={`${onest.variable} ${dmSerif.variable} ${bricolage.variable} ${jakarta.variable}`}><body>{children}</body></html>;
}
