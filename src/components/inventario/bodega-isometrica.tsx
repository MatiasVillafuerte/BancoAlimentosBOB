import type { LoteMapa, ZonaMapa } from "@/lib/inventario/mapa";

// Bodega en perspectiva isométrica: el piso mide 10 × 10 unidades y cada zona ocupa un cuadrante
// con sus cuatro estantes. Sobre cada estante se apila una caja por lote, del color de su vencimiento.
// Es un dibujo SVG generado en el servidor: no hay librerías 3D ni imágenes inventadas.

const ESCALA = 30, COS = Math.cos(Math.PI / 6), SEN = 0.5;
const ORIGEN: Record<string, [number, number]> = { Z1: [0, 0], Z2: [5.5, 0], Z3: [0, 5.5], Z4: [5.5, 5.5] };
const ALTO_CAJA = 0.42, MAX_CAJAS = 4;
// Rótulos en la esquina exterior de cada zona, fuera del piso, para que no tapen las cajas.
const ROTULO: Record<string, [number, number]> = { Z1: [0, -66], Z2: [262, 178], Z3: [-262, 178], Z4: [0, 330] };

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

export function BodegaIsometrica({ zonas }: { zonas: ZonaMapa[] }) {
  const piezas: { orden: number; nodo: React.ReactNode }[] = [];
  for (const z of zonas) {
    const [ox, oy] = ORIGEN[z.zona] || [0, 0];
    z.estantes.forEach((e, i) => {
      const x0 = ox + 0.35, x1 = ox + 3.3, y0 = oy + 0.35 + i * 1.05, y1 = y0 + 0.62;
      const lotes = e.lotes.slice(0, MAX_CAJAS);
      const etiqueta = `${z.zona}-${e.estante}: ${e.lotes.length ? e.lotes.map((l: LoteMapa) => `${l.codigo} ${l.producto}, ${nivelTexto[l.nivel]}`).join("; ") : "libre"}`;
      piezas.push({ orden: x1 + y1, nodo: <a key={`${z.zona}${e.estante}`} href={`/inventario?zona=${z.zona}`} aria-label={etiqueta} className="iso-estante">
        <title>{etiqueta}</title>
        <Prisma x0={x0} x1={x1} y0={y0} y1={y1} z0={0} z1={0.12} clase="iso-base" />
        {lotes.map((l, n) => <Prisma key={l.id} x0={x0 + 0.08} x1={x1 - 0.08} y0={y0 + 0.06} y1={y1 - 0.06}
          z0={0.12 + n * ALTO_CAJA} z1={0.12 + (n + 1) * ALTO_CAJA - 0.06} clase={`iso-caja nivel-${l.nivel}`} />)}
      </a> });
    });
    // Lotes ubicados en la zona pero sin estante: una tarima en la esquina libre de la zona.
    if (z.sinEstante.length) {
      const x0 = ox + 3.6, x1 = ox + 4.2, y0 = oy + 0.4, y1 = oy + 1.0, lotes = z.sinEstante.slice(0, MAX_CAJAS);
      const etiqueta = `${z.zona}, sin estante: ${z.sinEstante.map(l => `${l.codigo} ${l.producto}, ${nivelTexto[l.nivel]}`).join("; ")}`;
      piezas.push({ orden: x1 + y1, nodo: <a key={`${z.zona}tarima`} href={`/inventario?zona=${z.zona}`} aria-label={etiqueta} className="iso-estante">
        <title>{etiqueta}</title>
        <Prisma x0={x0} x1={x1} y0={y0} y1={y1} z0={0} z1={0.1} clase="iso-base iso-tarima" />
        {lotes.map((l, n) => <Prisma key={l.id} x0={x0 + 0.06} x1={x1 - 0.06} y0={y0 + 0.06} y1={y1 - 0.06}
          z0={0.1 + n * ALTO_CAJA} z1={0.1 + (n + 1) * ALTO_CAJA - 0.06} clase={`iso-caja nivel-${l.nivel}`} />)}
      </a> });
    }
  }
  piezas.sort((a, b) => a.orden - b.orden);
  const resumen = zonas.map(z => `${z.nombre}: ${z.total} ${z.total === 1 ? "lote" : "lotes"}`).join("; ");
  return <figure className="bodega-iso">
    <svg viewBox="-322 -92 644 444" role="group" aria-label={`Bodega en vista isométrica. ${resumen}`}>
      <polygon className="iso-piso" points={poligono([[-0.3, -0.3, 0], [10.3, -0.3, 0], [10.3, 10.3, 0], [-0.3, 10.3, 0]])} />
      {zonas.map(z => { const [ox, oy] = ORIGEN[z.zona] || [0, 0];
        return <polygon key={z.zona} className={`iso-zona iso-${z.zona}`} points={poligono([[ox, oy, 0], [ox + 4.5, oy, 0], [ox + 4.5, oy + 4.5, 0], [ox, oy + 4.5, 0]])} />; })}
      {piezas.map(p => p.nodo)}
      {zonas.map(z => { const [px, py] = ROTULO[z.zona] || [0, 0];
        return <g key={`t${z.zona}`} className="iso-rotulo" transform={`translate(${px} ${py})`}>
          <text textAnchor="middle"><tspan className="iso-rotulo-zona">{z.zona}</tspan> <tspan className="iso-rotulo-nombre">{z.nombre.replace(/^Z\d · /, "")}</tspan></text>
          <text y="15" textAnchor="middle" className="iso-rotulo-total">{z.total} {z.total === 1 ? "lote" : "lotes"}</text></g>; })}
    </svg>
    <figcaption><ul className="iso-leyenda" aria-label="Colores de las cajas">
      <li className="nivel-vencido">Vencido</li><li className="nivel-pronto">Vence en 14 días o menos</li><li className="nivel-ok">Con existencias</li><li className="nivel-sin_fecha">Sin fecha de vencimiento</li></ul>
      Cada caja es un lote con saldo en bodega, apilado en su estante (la tarima de la esquina guarda los que aún no tienen estante). Toca un estante para filtrar por zona.</figcaption>
  </figure>;
}
