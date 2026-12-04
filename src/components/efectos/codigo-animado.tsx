"use client";
import { useEffect, useState } from "react";

// Efecto «scramble» (video 9): al abrir un expediente, las letras del código se mezclan un instante
// y se ordenan hasta formar DON-, L- o ENT-. El servidor ya entrega el texto final, los lectores de
// pantalla leen solo el código real y con «reducir movimiento» no se anima.
const SIGNOS = "ABCDEFGHJKLMNPRSTUVXYZ0123456789";

export function CodigoAnimado({ texto }: { texto: string }) {
  const [visible, setVisible] = useState(texto);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const inicio = performance.now(), duracion = 650;
    let cuadro = 0;
    const paso = (ahora: number) => {
      const avance = Math.min((ahora - inicio) / duracion, 1), fijas = Math.floor(avance * texto.length);
      setVisible(texto.split("").map((c, i) => i < fijas || c === "-" ? c : SIGNOS[Math.floor(Math.random() * SIGNOS.length)]).join(""));
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [texto]);
  return <><span aria-hidden="true" className="codigo-animado">{visible}</span><span className="sr-only">{texto}</span></>;
}
