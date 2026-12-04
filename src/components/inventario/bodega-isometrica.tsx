"use client";
import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import type { LoteMapa, MuelleBodega, ZonaMapa } from "@/lib/inventario/mapa";
import { ImagenProducto } from "./imagen-producto";

// Bodega en perspectiva isométrica: el piso mide 10 × 10 unidades y cada zona ocupa un cuadrante
// con sus cuatro estantes. Sobre cada estante se apila una caja por lote, del color de su vencimiento.
// A la derecha está el muelle: un camión por cada entrega programada para hoy o atrasada.
// Es un dibujo SVG hecho con datos reales: no hay librerías 3D ni imágenes inventadas.

const ESCALA = 30, COS = Math.cos(Math.PI / 6), SEN = 0.5;
const ORIGEN: Record<string, [number, number]> = { Z1: [0, 0], Z2: [5.5, 0], Z3: [0, 5.5], Z4: [5.5, 5.5] };
const ALTO_CAJA = 0.42, MAX_CAJAS = 4, MAX_CAMIONES = 2;
// Rótulos en la esquina exterior de cada zona, fuera del piso, para que no tapen las cajas.
const ROTULO: Record<string, [number, number]> = { Z1: [0, -66], Z2: [236, 150], Z3: [-262, 178], Z4: [0, 330] };

type Punto = [number, number, number];
const proyectar = ([x, y, z]: Punto) => `${((x - y) * COS * ESCALA).toFixed(1)},${(((x + y) * SEN - z) * ESCALA).toFixed(1)}`;
const poligono = (pts: Punto[]) => pts.map(proyectar).join(" ");

/** Las tres caras visibles de un prisma (desde el frente): arriba, izquierda (y = y1) y derecha (x = x1). */
function Prisma({ x0, x1, y0, y1, z0, z1, clase }: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; clase: string }) {
  return <g className={clase}>
    <polygon className="cara-izq" points={poligono([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])} />
    <polygon className="cara-der" points={poligono([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]])} />
    <polygon className="cara-sup" points={poligono([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])} />
  </g>;
}

const nivelTexto = { vencido: "vencido", pronto: "vence pronto", ok: "con existencias", sin_fecha: "sin fecha de vencimiento" };
const numero = (n: number) => n.toLocaleString("es-BO", { maximumFractionDigits: 3 });
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/La_Paz" });
function venceTexto(l: LoteMapa) {
  if (!l.vence || l.dias === null) return "Sin fecha de vencimiento";
  const dias = l.dias < 0 ? `venció hace ${-l.dias} ${l.dias === -1 ? "día" : "días"}` : l.dias === 0 ? "vence hoy" : `faltan ${l.dias} ${l.dias === 1 ? "día" : "días"}`;
  return `${fechaCorta(l.vence)} · ${dias}`;
}

/** Ficha flotante del lote elegido, como los paneles sobre la escena de una bodega en 3D. */
function FichaLote({ lote, cerrar }: { lote: LoteMapa | null; cerrar: () => void }) {
  if (!lote) return <div className="iso-ficha iso-ficha-vacia" role="status"><strong>Toca una caja</strong><span>Verás el producto, su saldo y cuándo vence.</span></div>;
  const libre = Math.max(lote.enBodega - lote.reservada, 0);
  return <div className={`iso-ficha nivel-${lote.nivel}`} role="status" aria-live="polite">
    <button type="button" className="iso-ficha-cerrar" onClick={cerrar} aria-label="Cerrar la ficha del lote">×</button>
    <div className="iso-ficha-cabeza"><ImagenProducto producto={lote.producto} categoria={lote.categoria} tamano={46} />
      <div><strong>{lote.producto}</strong><span className="codigo">{lote.codigo} · {/^Z\d-E[1-4]$/.test(lote.ubicacion) ? lote.ubicacion : "sin estante"}</span></div></div>
    <dl><div><dt>En bodega</dt><dd>{numero(lote.enBodega)} <small>{lote.unidad}</small></dd></div>
      <div><dt>Reservado</dt><dd>{numero(lote.reservada)}</dd></div>
      <div><dt>Libre</dt><dd>{numero(libre)}</dd></div></dl>
    <p className="iso-ficha-vence"><span className="iso-punto" aria-hidden="true" />{venceTexto(lote)}</p>
    <Link href={`/inventario/${lote.id}`} className="iso-ficha-enlace">Abrir la ficha del lote →</Link>
  </div>;
}

/** Un camión visto desde el frente: rueda, caja de carga y cabina roja del BAB. */
function Camion({ y0, n }: { y0: number; n: number }) {
  const x0 = 11.15, x1 = 12.25;
  return <g className="iso-camion" style={{ animationDelay: `${n * 0.25}s` }}>
    <Prisma x0={x0 + 0.08} x1={x0 + 0.3} y0={y0 + 0.2} y1={y0 + 0.45} z0={0} z1={0.26} clase="iso-rueda" />
    <Prisma x0={x1 - 0.3} x1={x1 - 0.08} y0={y0 + 0.2} y1={y0 + 0.45} z0={0} z1={0.26} clase="iso-rueda" />
    <Prisma x0={x1 - 0.3} x1={x1 - 0.08} y0={y0 + 1.35} y1={y0 + 1.6} z0={0} z1={0.26} clase="iso-rueda" />
    <Prisma x0={x0} x1={x1} y0={y0} y1={y0 + 1.2} z0={0.24} z1={1.12} clase="iso-camion-carga" />
    <Prisma x0={x0 + 0.06} x1={x1 - 0.06} y0={y0 + 1.27} y1={y0 + 1.75} z0={0.24} z1={0.84} clase="iso-camion-cabina" />
  </g>;
}

export function BodegaIsometrica({ zonas, muelle }: { zonas: ZonaMapa[]; muelle: MuelleBodega }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const todos = zonas.flatMap(z => [...z.estantes.flatMap(e => e.lotes), ...z.sinEstante]);
  const lote = todos.find(l => l.id === elegido) || null;
  const elegir = (id: string) => setElegido(actual => actual === id ? null : id);
  const tecla = (id: string) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegir(id); } };

  const caja = (l: LoteMapa, n: number, x0: number, x1: number, y0: number, y1: number, base: number) =>
    <g key={l.id} role="button" tabIndex={0} aria-pressed={elegido === l.id} aria-label={`${l.codigo} ${l.producto}, ${nivelTexto[l.nivel]}`}
      className={`iso-caja-boton${elegido === l.id ? " elegida" : ""}`} onClick={() => elegir(l.id)} onKeyDown={tecla(l.id)}>
      <title>{`${l.codigo} · ${l.producto}`}</title>
      <Prisma x0={x0} x1={x1} y0={y0} y1={y1} z0={base + n * ALTO_CAJA} z1={base + (n + 1) * ALTO_CAJA - 0.06} clase={`iso-caja nivel-${l.nivel}`} />
    </g>;

  const piezas: { orden: number; nodo: React.ReactNode }[] = [];
  for (const z of zonas) {
    const [ox, oy] = ORIGEN[z.zona] || [0, 0];
    z.estantes.forEach((e, i) => {
      const x0 = ox + 0.35, x1 = ox + 3.3, y0 = oy + 0.35 + i * 1.05, y1 = y0 + 0.62;
      piezas.push({ orden: x1 + y1, nodo: <g key={`${z.zona}${e.estante}`} className="iso-estante">
        <a href={`/inventario?zona=${z.zona}`} aria-label={`Estante ${z.zona}-${e.estante}: ${e.lotes.length ? `${e.lotes.length} ${e.lotes.length === 1 ? "lote" : "lotes"}` : "libre"}. Filtrar la zona`}>
          <Prisma x0={x0} x1={x1} y0={y0} y1={y1} z0={0} z1={0.12} clase="iso-base" /></a>
        {e.lotes.slice(0, MAX_CAJAS).map((l, n) => caja(l, n, x0 + 0.08, x1 - 0.08, y0 + 0.06, y1 - 0.06, 0.12))}
      </g> });
    });
    // Lotes ubicados en la zona pero sin estante: una tarima en la esquina libre de la zona.
    if (z.sinEstante.length) {
      const x0 = ox + 3.6, x1 = ox + 4.2, y0 = oy + 0.4, y1 = oy + 1.0;
      piezas.push({ orden: x1 + y1, nodo: <g key={`${z.zona}tarima`} className="iso-estante">
        <Prisma x0={x0} x1={x1} y0={y0} y1={y1} z0={0} z1={0.1} clase="iso-base iso-tarima" />
        {z.sinEstante.slice(0, MAX_CAJAS).map((l, n) => caja(l, n, x0 + 0.06, x1 - 0.06, y0 + 0.06, y1 - 0.06, 0.1))}
      </g> });
    }
  }
  piezas.sort((a, b) => a.orden - b.orden);

  const total = todos.length, pronto = todos.filter(l => l.nivel === "pronto").length, vencidos = todos.filter(l => l.nivel === "vencido").length;
  const camiones = muelle.pendientes.slice(0, MAX_CAMIONES);
  const salidas = muelle.pendientes.length;
  const resumen = zonas.map(z => `${z.nombre}: ${z.total} ${z.total === 1 ? "lote" : "lotes"}`).join("; ");
  return <figure className="bodega-iso">
    <ul className="iso-indicadores" aria-label="La bodega ahora">
      <li><strong>{total}</strong><span>lotes en bodega</span></li>
      <li className="nivel-pronto"><strong>{pronto}</strong><span>vencen en 14 días</span></li>
      <li className="nivel-vencido"><strong>{vencidos}</strong><span>vencidos</span></li>
      <li className="iso-ind-muelle"><strong>{salidas}</strong><span>{salidas === 1 ? "salida pendiente" : "salidas pendientes"}{muelle.atrasadas ? ` · ${muelle.atrasadas} ${muelle.atrasadas === 1 ? "atrasada" : "atrasadas"}` : ""}</span></li>
    </ul>
    <div className="iso-escena">
      <svg viewBox="-322 -92 690 444" role="group" aria-label={`Bodega en vista isométrica. ${resumen}. Muelle: ${salidas} ${salidas === 1 ? "salida pendiente" : "salidas pendientes"}.`}>
        <polygon className="iso-piso" points={poligono([[-0.3, -0.3, 0], [10.3, -0.3, 0], [10.3, 10.3, 0], [-0.3, 10.3, 0]])} />
        {zonas.map(z => { const [ox, oy] = ORIGEN[z.zona] || [0, 0];
          return <polygon key={z.zona} className={`iso-zona iso-${z.zona}`} points={poligono([[ox, oy, 0], [ox + 4.5, oy, 0], [ox + 4.5, oy + 4.5, 0], [ox, oy + 4.5, 0]])} />; })}
        <polygon className="iso-muelle" points={poligono([[10.5, 2.2, 0], [12.9, 2.2, 0], [12.9, 7.6, 0], [10.5, 7.6, 0]])} />
        <polyline className="iso-muelle-borde" points={poligono([[12.9, 2.2, 0], [12.9, 7.6, 0]])} />
        {piezas.map(p => p.nodo)}
        <Link href="/entregas?estado=programada" aria-label={salidas ? `Muelle: ${camiones.map(c => `${c.codigo} para ${c.organizacion}${c.atrasada ? ", atrasada" : ""}`).join("; ")}. Ver entregas programadas` : "Muelle sin salidas pendientes. Ver entregas"} className="iso-muelle-enlace">
          <title>{salidas ? camiones.map(c => `${c.codigo} · ${c.organizacion}`).join("\n") : "Sin salidas pendientes"}</title>
          {camiones.map((c, n) => <Camion key={c.id} y0={2.7 + n * 2.5} n={n} />)}
          {!salidas && <text className="iso-muelle-vacio" x="170" y="232" textAnchor="middle">libre</text>}
        </Link>
        <g className="iso-rotulo" transform="translate(250 286)"><text textAnchor="middle"><tspan className="iso-rotulo-zona">Muelle</tspan></text>
          <text y="15" textAnchor="middle" className="iso-rotulo-total">{salidas ? `${salidas} ${salidas === 1 ? "salida" : "salidas"}${salidas > MAX_CAMIONES ? ` (${MAX_CAMIONES} a la vista)` : ""}` : "sin salidas hoy"}</text></g>
        {zonas.map(z => { const [px, py] = ROTULO[z.zona] || [0, 0];
          return <g key={`t${z.zona}`} className="iso-rotulo" transform={`translate(${px} ${py})`}>
            <text textAnchor="middle"><tspan className="iso-rotulo-zona">{z.zona}</tspan> <tspan className="iso-rotulo-nombre">{z.nombre.replace(/^Z\d · /, "")}</tspan></text>
            <text y="15" textAnchor="middle" className="iso-rotulo-total">{z.total} {z.total === 1 ? "lote" : "lotes"}</text></g>; })}
      </svg>
      <FichaLote lote={lote} cerrar={() => setElegido(null)} />
    </div>
    <figcaption><ul className="iso-leyenda" aria-label="Colores de las cajas">
      <li className="nivel-vencido">Vencido</li><li className="nivel-pronto">Vence en 14 días o menos</li><li className="nivel-ok">Con existencias</li><li className="nivel-sin_fecha">Sin fecha de vencimiento</li></ul>
      Cada caja es un lote con saldo; tócala para ver su ficha. Cada camión del muelle es una entrega programada para hoy o atrasada.</figcaption>
  </figure>;
}
