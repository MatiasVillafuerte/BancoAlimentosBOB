"use client";
import { useEffect, useMemo, useRef, useState } from "react";

type Punto = { lat: number; lng: number };
const TILE = 256, ALTO = 340;
const aPixel = (p: Punto, z: number) => {
  const escala = TILE * 2 ** z, s = Math.sin(p.lat * Math.PI / 180);
  return { x: (p.lng + 180) / 360 * escala, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * escala };
};

/**
 * Mapa de calles (teselas de OpenStreetMap) con la ruta dibujada encima.
 * Sin bibliotecas externas: proyección Web Mercator y una capa SVG.
 */
export function MapaRecorrido({ puntos, etiquetaInicio = "Salida", etiquetaFin = "Llegada", enVivo = false }:
  { puntos: Punto[]; etiquetaInicio?: string; etiquetaFin?: string; enVivo?: boolean }) {
  const caja = useRef<HTMLDivElement>(null), [ancho, setAncho] = useState(720), [ajusteZoom, setAjuste] = useState(0);
  useEffect(() => {
    const el = caja.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(240, Math.round(e.contentRect.width)))); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vista = useMemo(() => {
    if (!puntos.length) return null;
    let z = 17;
    if (puntos.length > 1) for (z = 18; z > 3; z--) {
      const px = puntos.map(p => aPixel(p, z)), xs = px.map(p => p.x), ys = px.map(p => p.y);
      if (Math.max(...xs) - Math.min(...xs) < ancho - 70 && Math.max(...ys) - Math.min(...ys) < ALTO - 70) break;
    }
    z = Math.min(19, Math.max(3, z + ajusteZoom));
    const px = puntos.map(p => aPixel(p, z)), xs = px.map(p => p.x), ys = px.map(p => p.y);
    const cx = enVivo ? px[px.length - 1].x : (Math.min(...xs) + Math.max(...xs)) / 2, cy = enVivo ? px[px.length - 1].y : (Math.min(...ys) + Math.max(...ys)) / 2;
    const x0 = cx - ancho / 2, y0 = cy - ALTO / 2, n = 2 ** z, teselas: { x: number; y: number; izq: number; arr: number }[] = [];
    for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + ancho) / TILE); tx++)
      for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + ALTO) / TILE); ty++)
        if (ty >= 0 && ty < n) teselas.push({ x: ((tx % n) + n) % n, y: ty, izq: tx * TILE - x0, arr: ty * TILE - y0 });
    return { z, teselas, ruta: px.map(p => ({ x: p.x - x0, y: p.y - y0 })) };
  }, [puntos, ancho, ajusteZoom, enVivo]);
  if (!vista) return <div className="mapa-recorrido mapa-vacio" ref={caja}><p>Todavía no hay puntos GPS de este viaje.</p></div>;
  const ini = vista.ruta[0], fin = vista.ruta[vista.ruta.length - 1];
  return <div className="mapa-recorrido" ref={caja} style={{ height: ALTO }}>
    {vista.teselas.map(t => /* eslint-disable-next-line @next/next/no-img-element */
      <img key={`${vista.z}-${t.x}-${t.y}-${t.izq}`} src={`https://tile.openstreetmap.org/${vista.z}/${t.x}/${t.y}.png`} alt="" draggable={false}
        referrerPolicy="strict-origin-when-cross-origin" style={{ left: t.izq, top: t.arr }} />)}
    <svg className="mapa-capa" width={ancho} height={ALTO} aria-label={`Ruta de ${puntos.length} puntos GPS`} role="img">
      <polyline points={vista.ruta.map(p => `${p.x},${p.y}`).join(" ")} className="mapa-ruta-sombra" />
      <polyline points={vista.ruta.map(p => `${p.x},${p.y}`).join(" ")} className="mapa-ruta" pathLength={1} />
      <g className="mapa-marca inicio" transform={`translate(${ini.x},${ini.y})`}><circle r="9" /><text y="-14">{etiquetaInicio}</text></g>
      {vista.ruta.length > 1 && <g className={`mapa-marca fin${enVivo ? " vivo" : ""}`} transform={`translate(${fin.x},${fin.y})`}><circle r="9" /><text y="-14">{etiquetaFin}</text></g>}
    </svg>
    <div className="mapa-zoom"><button type="button" onClick={() => setAjuste(a => Math.min(a + 1, 4))} aria-label="Acercar">+</button>
      <button type="button" onClick={() => setAjuste(a => Math.max(a - 1, -6))} aria-label="Alejar">−</button></div>
    <a className="mapa-atribucion" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© colaboradores de OpenStreetMap</a>
  </div>;
}
