"use client";
import { useEffect, useRef, useState } from "react";

/** Recuadro para firmar con el dedo, lápiz o ratón. Entrega un PNG transparente como data URL. */
export function PadFirma({ onCambio }: { onCambio: (dataUrl: string) => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null), dibujando = useRef(false), ultimo = useRef<{ x: number; y: number } | null>(null);
  const [vacio, setVacio] = useState(true);
  useEffect(() => {
    const c = lienzo.current; if (!c) return;
    const escala = Math.min(window.devicePixelRatio || 1, 2), ancho = c.clientWidth || 560;
    c.width = Math.round(ancho * escala); c.height = Math.round(180 * escala);
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.scale(escala, escala); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 2.4; ctx.strokeStyle = "#1d2a5c";
  }, []);
  function punto(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function iniciar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId); dibujando.current = true; ultimo.current = punto(e);
    const ctx = e.currentTarget.getContext("2d"); const p = ultimo.current;
    if (ctx) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.1, 0, Math.PI * 2); ctx.fillStyle = "#1d2a5c"; ctx.fill(); }
  }
  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dibujando.current || !ultimo.current) return;
    const ctx = e.currentTarget.getContext("2d"), p = punto(e); if (!ctx) return;
    ctx.beginPath(); ctx.moveTo(ultimo.current.x, ultimo.current.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ultimo.current = p;
  }
  function terminar(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dibujando.current) return; dibujando.current = false; ultimo.current = null;
    setVacio(false); onCambio(e.currentTarget.toDataURL("image/png"));
  }
  function borrar() {
    const c = lienzo.current, ctx = c?.getContext("2d"); if (!c || !ctx) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore();
    setVacio(true); onCambio("");
  }
  return <div className={`pad-firma${vacio ? " vacio" : ""}`}>
    <canvas ref={lienzo} aria-label="Recuadro de firma. Firma con el dedo, un lápiz o el ratón." role="img"
      onPointerDown={iniciar} onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar} />
    <span className="pad-firma-linea" aria-hidden="true">Firme sobre la línea</span>
    <button type="button" className="button button-secondary pad-firma-borrar" onClick={borrar} disabled={vacio}>Borrar firma</button>
  </div>;
}
