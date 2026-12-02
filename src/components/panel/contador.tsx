"use client";
import { useEffect, useState } from "react";

// Cifra que sube desde 0 hasta su valor al aparecer. Con «reducir movimiento» o con la
// pestaña en segundo plano muestra el valor directo, y siempre termina en el valor real.
export function Contador({ valor, duracion = 900 }: { valor: number; duracion?: number }) {
  const [mostrado, setMostrado] = useState(valor);
  useEffect(() => {
    if (valor <= 0) return;
    if (document.visibilityState !== "visible" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let marco = 0;
    const t0 = performance.now();
    const paso = (t: number) => {
      const avance = Math.min(1, (t - t0) / duracion);
      setMostrado(Math.round(valor * (1 - Math.pow(1 - avance, 3))));
      if (avance < 1) marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    const final = setTimeout(() => { cancelAnimationFrame(marco); setMostrado(valor); }, duracion + 100);
    return () => { cancelAnimationFrame(marco); clearTimeout(final); setMostrado(valor); };
  }, [valor, duracion]);
  return <span className="contador">{new Intl.NumberFormat("es-BO").format(mostrado)}</span>;
}
