import type { Metadata } from "next";
import { DM_Serif_Display, Onest } from "next/font/google";
import "./globals.css";
import "./tema.css";

const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-dm-serif", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Banco de Alimentos de Bolivia", template: "%s · BAB" },
  description: "Sistema académico de expedientes y trazabilidad de donaciones."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={`${onest.variable} ${dmSerif.variable}`}><body>{children}</body></html>;
}
