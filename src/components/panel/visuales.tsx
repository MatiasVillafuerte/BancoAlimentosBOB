import type { MesActividad, PuntoLinea } from "@/lib/panel";

// Gráficos del panel dibujados con SVG, sin librerías. Cada uno anima al cargar (ver marca.css)
// y trae su texto alternativo para lectores de pantalla.

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

// 1. Anillos de progreso: tres metas que se llenan.
export type Meta = { titulo: string; valor: number; total: number; color: string; detalle: string };
export function AnillosProgreso({ metas }: { metas: Meta[] }) {
  return <div className="anillos">
    {metas.map((m, i) => {
      const p = pct(m.valor, m.total);
      return <figure key={m.titulo} className="anillo-meta" style={{ "--color": m.color, "--retraso": `${i * 150}ms` } as React.CSSProperties}>
        <svg viewBox="0 0 120 120" role="img" aria-label={`${m.titulo}: ${m.valor} de ${m.total}, ${p} por ciento`}>
          <circle cx="60" cy="60" r="50" className="pista" pathLength={100} />
          <circle cx="60" cy="60" r="50" className="relleno" pathLength={100} style={{ strokeDasharray: `${p} 100` }} />
          <text x="60" y="58" textAnchor="middle" className="anillo-valor">{p}%</text>
          <text x="60" y="78" textAnchor="middle" className="anillo-sub">{m.valor} de {m.total}</text>
        </svg>
        <figcaption><strong>{m.titulo}</strong><span>{m.detalle}</span></figcaption>
      </figure>;
    })}
  </div>;
}

// 4. Medidor semicircular.
export function Medidor({ valor, total, etiqueta }: { valor: number; total: number; etiqueta: string }) {
  const p = pct(valor, total);
  const angulo = Math.PI * (1 - p / 100), x = 120 + 92 * Math.cos(angulo), y = 120 - 92 * Math.sin(angulo);
  return <figure className="medidor">
    <svg viewBox="0 0 240 140" role="img" aria-label={`${etiqueta}: ${p} por ciento, ${valor} de ${total}`}>
      <defs><linearGradient id="grad-medidor" x1="0" x2="1">
        <stop offset="0" stopColor="#c02126" /><stop offset=".5" stopColor="#f2b33d" /><stop offset="1" stopColor="#1f8a5b" />
      </linearGradient></defs>
      <path d="M28 120 A92 92 0 0 1 212 120" className="medidor-pista" pathLength={100} />
      <path d="M28 120 A92 92 0 0 1 212 120" className="medidor-relleno" pathLength={100} style={{ strokeDasharray: `${p} 100` }} />
      <circle cx={x} cy={y} r="9" className="medidor-punta" />
      <text x="120" y="104" textAnchor="middle" className="medidor-valor">{p}%</text>
      <text x="28" y="136" textAnchor="middle" className="medidor-eje">0</text>
      <text x="212" y="136" textAnchor="middle" className="medidor-eje">100</text>
    </svg>
    <figcaption>{valor} de {total} {etiqueta}</figcaption>
  </figure>;
}

// 2. Área suave: curvas de llegadas y salidas por mes.
function curva(puntos: [number, number][]) {
  let d = `M${puntos[0][0]},${puntos[0][1]}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const p0 = puntos[i - 1] || puntos[i], p1 = puntos[i], p2 = puntos[i + 1], p3 = puntos[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${Math.min(c1[1], 200)} ${c2[0]},${Math.min(c2[1], 200)} ${p2[0]},${p2[1]}`;
  }
  return d;
}
export function AreaActividad({ datos }: { datos: MesActividad[] }) {
  const ancho = 640, alto = 200, izq = 34, der = 12;
  const max = Math.max(2, ...datos.flatMap(d => [d.donaciones, d.entregas]));
  const tope = Math.ceil(max / 2) * 2;
  const x = (i: number) => izq + (i * (ancho - izq - der)) / (datos.length - 1);
  const y = (v: number) => 12 + (alto - 12) * (1 - v / tope);
  const serie = (k: "donaciones" | "entregas") => datos.map((d, i) => [x(i), y(d[k])] as [number, number]);
  const linea = (k: "donaciones" | "entregas") => curva(serie(k));
  const area = (k: "donaciones" | "entregas") => `${linea(k)} L${x(datos.length - 1)},${alto} L${izq},${alto} Z`;
  const marcas = [0, tope / 2, tope];
  return <figure className="area-actividad">
    <div className="leyenda-chica"><span><i className="c-rojo" /> Donaciones recibidas</span><span><i className="c-verde" /> Entregas realizadas</span></div>
    <svg viewBox={`0 0 ${ancho} ${alto + 28}`} role="img" aria-label={"Actividad mensual: " + datos.map(d => `${d.etiqueta} ${d.donaciones} donaciones y ${d.entregas} entregas`).join("; ")}>
      <defs>
        <linearGradient id="g-rojo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c02126" stopOpacity=".32" /><stop offset="1" stopColor="#c02126" stopOpacity="0" /></linearGradient>
        <linearGradient id="g-verde" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f8a5b" stopOpacity=".32" /><stop offset="1" stopColor="#1f8a5b" stopOpacity="0" /></linearGradient>
      </defs>
      {marcas.map(m => <g key={m}><line x1={izq} x2={ancho - der} y1={y(m)} y2={y(m)} className="rejilla-linea" />
        <text x={izq - 8} y={y(m) + 4} textAnchor="end" className="eje-texto">{m}</text></g>)}
      <path d={area("donaciones")} fill="url(#g-rojo)" className="area-relleno" />
      <path d={area("entregas")} fill="url(#g-verde)" className="area-relleno" />
      <path d={linea("donaciones")} className="area-linea l-rojo" pathLength={1} />
      <path d={linea("entregas")} className="area-linea l-verde" pathLength={1} />
      {datos.map((d, i) => <g key={d.clave} className="area-mes">
        <circle cx={x(i)} cy={y(d.donaciones)} r="5" className="p-rojo"><title>{`${d.etiqueta}: ${d.donaciones} donaciones`}</title></circle>
        <circle cx={x(i)} cy={y(d.entregas)} r="5" className="p-verde"><title>{`${d.etiqueta}: ${d.entregas} entregas`}</title></circle>
        {d.donaciones > 0 && <text x={x(i)} y={y(d.donaciones) - 12} textAnchor="middle" className="valor-punto">{d.donaciones}</text>}
        <text x={x(i)} y={alto + 22} textAnchor="middle" className="eje-texto mes-eje">{d.etiqueta}</text>
      </g>)}
    </svg>
  </figure>;
}

// 3. Dona con el total al centro.
export type Porcion = { nombre: string; valor: number; color: string };
export function Dona({ porciones, unidad }: { porciones: Porcion[]; unidad: string }) {
  const total = porciones.reduce((s, p) => s + p.valor, 0);
  let acumulado = 0;
  return <div className="dona">
    <svg viewBox="0 0 160 160" role="img" aria-label={porciones.map(p => `${p.nombre}: ${p.valor}`).join(", ")}>
      <g transform="rotate(-90 80 80)">
        <circle cx="80" cy="80" r="58" className="dona-pista" pathLength={100} />
        {total > 0 && porciones.filter(p => p.valor > 0).map((p, i) => {
          const largo = (p.valor / total) * 100, desde = acumulado;
          acumulado += largo;
          return <circle key={p.nombre} cx="80" cy="80" r="58" className="dona-tramo" pathLength={100} stroke={p.color}
            style={{ strokeDasharray: `${Math.max(0, largo - 1.2)} 100`, strokeDashoffset: -desde, animationDelay: `${i * 120}ms` }}>
            <title>{`${p.nombre}: ${p.valor}`}</title></circle>;
        })}
      </g>
      <text x="80" y="84" textAnchor="middle" className="dona-total">{total}</text>
      <text x="80" y="104" textAnchor="middle" className="dona-unidad">{unidad}</text>
    </svg>
    <ul className="leyenda-lista">{porciones.map(p => <li key={p.nombre}><i style={{ background: p.color }} />
      <span>{p.nombre}</span><strong>{p.valor}</strong><small>{pct(p.valor, total)}%</small></li>)}</ul>
  </div>;
}

// 5. Área polar: porciones del mismo ángulo cuyo radio crece con la cantidad.
export function AreaPolar({ porciones }: { porciones: Porcion[] }) {
  const visibles = porciones.filter(p => p.valor > 0);
  const max = Math.max(1, ...visibles.map(p => p.valor)), paso = (2 * Math.PI) / Math.max(1, visibles.length);
  const sector = (r: number, i: number) => {
    const a0 = -Math.PI / 2 + i * paso + 0.03, a1 = a0 + paso - 0.06;
    const p = (a: number) => `${(80 + r * Math.cos(a)).toFixed(2)},${(80 + r * Math.sin(a)).toFixed(2)}`;
    return `M80,80 L${p(a0)} A${r},${r} 0 ${paso > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
  };
  return <div className="dona polar">
    <svg viewBox="0 0 160 160" role="img" aria-label={visibles.map(p => `${p.nombre}: ${p.valor}`).join(", ")}>
      {[24, 46, 68].map(r => <circle key={r} cx="80" cy="80" r={r} className="polar-guia" />)}
      {visibles.map((p, i) => <path key={p.nombre} d={sector(18 + 52 * (p.valor / max), i)} fill={p.color}
        className="polar-sector" style={{ animationDelay: `${i * 110}ms` }}><title>{`${p.nombre}: ${p.valor}`}</title></path>)}
    </svg>
    <ul className="leyenda-lista">{porciones.map(p => <li key={p.nombre}><i style={{ background: p.color }} />
      <span>{p.nombre}</span><strong>{p.valor}</strong></li>)}</ul>
  </div>;
}

// 6. Línea de tiempo: cada operación como un punto en su fecha.
export function LineaTiempo({ desde, hasta, puntos }: { desde: string; hasta: string; puntos: PuntoLinea[] }) {
  const ancho = 640, izq = 70, der = 16, t0 = Date.parse(desde), t1 = Date.parse(hasta);
  const x = (f: string) => izq + ((Date.parse(f) - t0) / (t1 - t0)) * (ancho - izq - der);
  const carril = { donacion: 46, entrega: 112 };
  const meses: { x: number; etiqueta: string }[] = [];
  const cursor = new Date(t0); cursor.setUTCDate(1); cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  while (cursor.getTime() <= t1) {
    meses.push({ x: x(cursor.toISOString()), etiqueta: new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" }).format(cursor) });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  const fecha = (f: string) => new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", timeZone: "America/La_Paz" }).format(new Date(f));
  return <figure className="linea-tiempo">
    <svg viewBox={`0 0 ${ancho} 170`} role="img" aria-label={`Operaciones de los últimos 90 días: ${puntos.filter(p => p.tipo === "donacion").length} donaciones y ${puntos.filter(p => p.tipo === "entrega").length} entregas`}>
      <text x="0" y={carril.donacion + 4} className="carril-texto">Llegó</text>
      <text x="0" y={carril.entrega + 4} className="carril-texto">Salió</text>
      <line x1={izq} x2={ancho - der} y1={carril.donacion} y2={carril.donacion} className="carril" />
      <line x1={izq} x2={ancho - der} y1={carril.entrega} y2={carril.entrega} className="carril" />
      {meses.map(m => <g key={m.x}><line x1={m.x} x2={m.x} y1="16" y2="136" className="rejilla-linea" />
        <text x={m.x} y="160" textAnchor="middle" className="eje-texto mes-eje">{m.etiqueta}</text></g>)}
      <text x={ancho - der} y="10" textAnchor="end" className="eje-texto">hoy</text>
      <line x1={ancho - der} x2={ancho - der} y1="16" y2="136" className="linea-hoy" />
      {puntos.map((p, i) => <a key={p.id} href={`/${p.tipo === "donacion" ? "donaciones" : "entregas"}/${p.id}`}>
        <circle cx={x(p.fecha)} cy={carril[p.tipo]} r="9" className={"punto-op " + (p.tipo === "donacion" ? "p-rojo" : "p-verde")}
          style={{ animationDelay: `${i * 60}ms` }}><title>{`${p.codigo} · ${fecha(p.fecha)}`}</title></circle></a>)}
    </svg>
    {puntos.length === 0 ? <p className="vacio-linea">No hubo operaciones en los últimos 90 días.</p> :
      <div className="linea-resumen">
        <span><i className="c-rojo" /><strong>{puntos.filter(p => p.tipo === "donacion").length}</strong> llegadas</span>
        <span><i className="c-verde" /><strong>{puntos.filter(p => p.tipo === "entrega").length}</strong> salidas</span>
        <span>Última: <strong>{puntos.map(p => p.fecha).sort().slice(-1).map(fecha)[0]}</strong></span>
      </div>}
  </figure>;
}
