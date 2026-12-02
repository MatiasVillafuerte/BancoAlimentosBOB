import type { MesActividad } from "@/lib/panel";

function techo(maximo: number) {
  if (maximo <= 4) return 4;
  const paso = Math.pow(10, Math.floor(Math.log10(maximo)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * paso >= maximo) return m * paso;
  return 10 * paso;
}

// Columnas agrupadas: donaciones recibidas y entregas realizadas por mes.
export function GraficoActividad({ datos }: { datos: MesActividad[] }) {
  const max = techo(Math.max(1, ...datos.flatMap(d => [d.donaciones, d.entregas])));
  const marcas = [max, max / 2, 0];
  return <figure className="grafico">
    <div className="leyenda" aria-hidden="true">
      <span><i className="serie-donaciones" /> Donaciones recibidas</span>
      <span><i className="serie-entregas" /> Entregas realizadas</span>
    </div>
    <div className="columnas" role="img" aria-label={"Actividad de los últimos seis meses: " + datos.map(d => `${d.etiqueta}, ${d.donaciones} donaciones y ${d.entregas} entregas`).join("; ")}>
      <div className="eje-y" aria-hidden="true">{marcas.map(m => <span key={m}>{Number.isInteger(m) ? m : m.toFixed(1)}</span>)}</div>
      <div className="zona-columnas">
        <div className="rejilla" aria-hidden="true"><i /><i /><i /></div>
        {datos.map((d, i) => <div className="mes" key={d.clave} tabIndex={0} aria-label={`${d.etiqueta}: ${d.donaciones} donaciones, ${d.entregas} entregas`}>
          <div className="par">
            <span className="columna serie-donaciones" style={{ height: `${(d.donaciones / max) * 100}%`, animationDelay: `${i * 60}ms` }}>
              {d.donaciones > 0 && <b>{d.donaciones}</b>}</span>
            <span className="columna serie-entregas" style={{ height: `${(d.entregas / max) * 100}%`, animationDelay: `${i * 60 + 30}ms` }}>
              {d.entregas > 0 && <b>{d.entregas}</b>}</span>
          </div>
          <span className="mes-etiqueta">{d.etiqueta}</span>
          <span className="tooltip" role="tooltip"><strong>{d.etiqueta}</strong>
            <span><i className="serie-donaciones" /> {d.donaciones} donaciones</span>
            <span><i className="serie-entregas" /> {d.entregas} entregas</span></span>
        </div>)}
      </div>
    </div>
    <table className="sr-only"><caption>Actividad mensual</caption><thead><tr><th>Mes</th><th>Donaciones</th><th>Entregas</th></tr></thead>
      <tbody>{datos.map(d => <tr key={d.clave}><td>{d.etiqueta}</td><td>{d.donaciones}</td><td>{d.entregas}</td></tr>)}</tbody></table>
  </figure>;
}

export type Segmento = { nombre: string; valor: number; clase: string; enlace?: string };

// Barra apilada con el estado documental de todas las operaciones.
export function BarraEstados({ segmentos }: { segmentos: Segmento[] }) {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  return <div className="estados">
    <div className="barra-apilada" role="img" aria-label={segmentos.map(s => `${s.nombre}: ${s.valor}`).join(", ")}>
      {total === 0 ? <span className="vacio" /> : segmentos.filter(s => s.valor > 0).map(s =>
        <span key={s.nombre} className={s.clase} style={{ flexGrow: s.valor }} title={`${s.nombre}: ${s.valor} de ${total}`} />)}
    </div>
    <ul className="estados-lista">
      {segmentos.map(s => <li key={s.nombre}><i className={s.clase} aria-hidden="true" />
        <span>{s.nombre}</span><strong>{s.valor}</strong>
        <small>{total ? Math.round((s.valor / total) * 100) : 0}%</small></li>)}
    </ul>
  </div>;
}

// Barras horizontales: lotes con saldo apto en cada zona de bodega.
export function BarrasZonas({ zonas }: { zonas: { id: string; nombre: string; lotes: number }[] }) {
  const max = Math.max(1, ...zonas.map(z => z.lotes));
  return <ul className="zonas">
    {zonas.map(z => <li key={z.id}>
      <span className="zona-nombre"><strong>{z.id}</strong> {z.nombre}</span>
      <span className="zona-pista"><span className={"zona-barra zona-" + z.id.toLowerCase()} style={{ width: `${(z.lotes / max) * 100}%` }} /></span>
      <span className="zona-valor">{z.lotes}</span>
    </li>)}
  </ul>;
}

// Anillo con el estado documental. Cada tramo se dibuja al cargar la página.
export function AnilloEstados({ segmentos }: { segmentos: Segmento[] }) {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  const radio = 52, circunferencia = 2 * Math.PI * radio;
  let recorrido = 0;
  return <div className="estados anillo-estados">
    <div className="anillo">
      <svg viewBox="0 0 140 140" role="img" aria-label={segmentos.map(s => `${s.nombre}: ${s.valor}`).join(", ")}>
        <circle cx="70" cy="70" r={radio} className="anillo-fondo" />
        {total > 0 && segmentos.filter(s => s.valor > 0).map((s, i) => {
          const largo = (s.valor / total) * circunferencia, desde = recorrido;
          recorrido += largo;
          return <circle key={s.nombre} cx="70" cy="70" r={radio} className={"anillo-tramo " + s.clase}
            style={{ strokeDasharray: `${Math.max(0, largo - 3)} ${circunferencia}`, strokeDashoffset: -desde, animationDelay: `${150 + i * 120}ms`, "--largo": `${Math.max(0, largo - 3)}px` } as React.CSSProperties} />;
        })}
      </svg>
      <div className="anillo-centro"><strong>{total}</strong><span>operaciones</span></div>
    </div>
    <ul className="estados-lista">
      {segmentos.map(s => <li key={s.nombre}><i className={s.clase} aria-hidden="true" />
        <span>{s.nombre}</span><strong>{s.valor}</strong>
        <small>{total ? Math.round((s.valor / total) * 100) : 0}%</small></li>)}
    </ul>
  </div>;
}

// Recorrido de una donación en cuatro pasos, con la cifra de cada uno.
export type PasoRecorrido = { titulo: string; valor: number; detalle: string; color: string; enlace: string };
export function Recorrido({ pasos }: { pasos: PasoRecorrido[] }) {
  return <ol className="recorrido-panel">
    {pasos.map((p, i) => <li key={p.titulo} className={"paso-" + p.color} style={{ animationDelay: `${i * 90}ms` }}>
      <a href={p.enlace}><span className="paso-numero" aria-hidden="true">{i + 1}</span>
        <strong className="paso-valor">{p.valor}</strong>
        <span className="paso-titulo">{p.titulo}</span>
        <span className="paso-detalle">{p.detalle}</span></a>
    </li>)}
  </ol>;
}

// Qué tan completos están los expedientes, explicado en palabras.
const EXPLICACION: Record<string, string> = {
  "Por documentar": "Les faltan fotos o datos",
  "Por revisar": "Esperan la aprobación de administración",
  "Con observaciones": "Deben corregirse y reenviarse",
  "Completadas": "Aprobadas con su evidencia",
};
export function AvanceDocumental({ segmentos }: { segmentos: Segmento[] }) {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  const completas = segmentos.find(s => s.clase === "seg-completada")?.valor || 0;
  const porcentaje = total ? Math.round((completas / total) * 100) : 0;
  return <div className="avance">
    <div className="avance-cifra"><strong>{porcentaje}%</strong>
      <span>{completas} de {total} expedientes completos</span></div>
    <div className="avance-barra" role="img" aria-label={segmentos.map(s => `${s.nombre}: ${s.valor}`).join(", ")}>
      {segmentos.filter(s => s.valor > 0).map((s, i) =>
        <span key={s.nombre} className={s.clase} style={{ flexGrow: s.valor, animationDelay: `${200 + i * 120}ms` }} title={`${s.nombre}: ${s.valor}`} />)}
    </div>
    <ul className="avance-lista">
      {segmentos.map(s => <li key={s.nombre} className={s.valor ? undefined : "en-cero"}>
        <i className={s.clase} aria-hidden="true" />
        <span><b>{s.nombre}</b><small>{EXPLICACION[s.nombre]}</small></span>
        <strong>{s.valor}</strong></li>)}
    </ul>
  </div>;
}

// Resumen en palabras del gráfico de actividad, para leerlo sin interpretar barras.
export function ResumenActividad({ datos }: { datos: MesActividad[] }) {
  const donaciones = datos.reduce((s, d) => s + d.donaciones, 0), entregas = datos.reduce((s, d) => s + d.entregas, 0);
  const mejor = datos.reduce((m, d) => d.donaciones + d.entregas > m.donaciones + m.entregas ? d : m, datos[0]);
  const activos = datos.filter(d => d.donaciones + d.entregas > 0).length;
  return <div className="resumen-actividad">
    <div><strong>{donaciones}</strong><span>donaciones recibidas</span></div>
    <div><strong>{entregas}</strong><span>entregas realizadas</span></div>
    <div><strong className="mes-capital">{mejor.donaciones + mejor.entregas > 0 ? mejor.etiqueta : "—"}</strong><span>mes con más movimiento</span></div>
    <p>{activos === 0 ? "No hubo movimiento en los últimos seis meses." :
      `Hubo movimiento en ${activos} de los últimos 6 meses. Cada barra roja es lo que llegó y cada barra verde lo que salió ese mes.`}</p>
  </div>;
}
