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
      <span className="zona-pista"><span className="zona-barra" style={{ width: `${(z.lotes / max) * 100}%` }} /></span>
      <span className="zona-valor">{z.lotes}</span>
    </li>)}
  </ul>;
}
