// Objetos 3D propios (video 7) para el inicio de sesión: una tarima con cajas de alimentos, un saco
// y el camión del BAB, modelados en perspectiva isométrica con polígonos (low-poly).
// Es un dibujo hecho a mano en SVG, sin modelos ni imágenes descargadas. Es decorativo.

const E = 26, COS = Math.cos(Math.PI / 6), SEN = 0.5;
type P = [number, number, number];
const pr = ([x, y, z]: P) => `${((x - y) * COS * E).toFixed(1)},${(((x + y) * SEN - z) * E).toFixed(1)}`;
const pol = (ps: P[]) => ps.map(pr).join(" ");

function Caja({ x, y, z, a, b, h, clase }: { x: number; y: number; z: number; a: number; b: number; h: number; clase: string }) {
  const x1 = x + a, y1 = y + b, z1 = z + h;
  return <g className={clase}>
    <polygon className="c-izq" points={pol([[x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]])} />
    <polygon className="c-der" points={pol([[x1, y, z], [x1, y1, z], [x1, y1, z1], [x1, y, z1]])} />
    <polygon className="c-sup" points={pol([[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]])} />
  </g>;
}

export function Escena3D() {
  return <svg className="escena-3d" viewBox="-150 -110 300 190" aria-hidden="true" focusable="false">
    <ellipse cx="5" cy="22" rx="135" ry="38" className="e3-sombra" />
    {/* Tarima y cajas de alimentos: maíz (secos), verde (frescos), lago (lácteos) */}
    <g className="e3-flota">
      <Caja x={-3.2} y={-0.6} z={0} a={2.6} b={2.6} h={0.28} clase="e3-tarima" />
      <Caja x={-3.05} y={-0.45} z={0.28} a={1.15} b={1.15} h={0.95} clase="e3-caja e3-maiz" />
      <Caja x={-1.8} y={-0.45} z={0.28} a={1.15} b={1.15} h={0.95} clase="e3-caja e3-verde" />
      <Caja x={-3.05} y={0.8} z={0.28} a={1.15} b={1.15} h={0.95} clase="e3-caja e3-lago" />
      <Caja x={-1.8} y={0.8} z={0.28} a={1.15} b={1.15} h={0.95} clase="e3-caja e3-maiz" />
      <Caja x={-2.45} y={0.15} z={1.23} a={1.15} b={1.15} h={0.95} clase="e3-caja e3-crema" />
      <polygon className="e3-cinta" points={pol([[-2.45, 0.68, 2.18], [-1.3, 0.68, 2.18], [-1.3, 0.78, 2.18], [-2.45, 0.78, 2.18]])} />
    </g>
    {/* Saco de quinua */}
    <g className="e3-flota e3-retraso">
      <Caja x={-0.6} y={2.6} z={0} a={0.9} b={0.7} h={1.0} clase="e3-saco" />
      <polygon className="e3-saco-boca" points={pol([[-0.5, 2.7, 1.0], [0.2, 2.7, 1.0], [0.1, 3.2, 1.25], [-0.4, 3.2, 1.25]])} />
    </g>
    {/* Camión del BAB: caja de carga larga, franja maíz y cabina roja */}
    <g className="e3-camion">
      <Caja x={2.75} y={-2.6} z={0} a={0.3} b={0.42} h={0.42} clase="e3-rueda" />
      <Caja x={2.75} y={-0.9} z={0} a={0.3} b={0.42} h={0.42} clase="e3-rueda" />
      <Caja x={2.75} y={0.55} z={0} a={0.3} b={0.42} h={0.42} clase="e3-rueda" />
      <Caja x={1.4} y={-3.0} z={0.35} a={1.6} b={3.0} h={1.55} clase="e3-carga" />
      <polygon className="e3-franja" points={pol([[1.4, 0, 0.85], [3.0, 0, 0.85], [3.0, 0, 1.1], [1.4, 0, 1.1]])} />
      <Caja x={1.45} y={0.1} z={0.35} a={1.5} b={1.05} h={1.2} clase="e3-cabina" />
      <polygon className="e3-vidrio" points={pol([[1.6, 1.15, 1.0], [2.8, 1.15, 1.0], [2.8, 1.15, 1.42], [1.6, 1.15, 1.42]])} />
      <polygon className="e3-vidrio" points={pol([[2.95, 0.25, 1.0], [2.95, 0.95, 1.0], [2.95, 0.95, 1.42], [2.95, 0.25, 1.42]])} />
    </g>
  </svg>;
}
