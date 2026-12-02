// Gráficos del informe: kilos por mes y entregas por organización.
export type MesKilos = { clave: string; etiqueta: string; recibidos: number; entregados: number };
export type OrganizacionEntregas = { nombre: string; entregas: number; kg: number };

export function GraficoKilos({ meses }: { meses: MesKilos[] }) {
  const max = Math.max(1, ...meses.flatMap(m => [m.recibidos, m.entregados]));
  return <figure className="grafico">
    <div className="leyenda" aria-hidden="true">
      <span><i className="serie-donaciones" /> Kilos recibidos</span>
      <span><i className="serie-entregas" /> Kilos entregados</span>
    </div>
    <div className="columnas" role="img" aria-label={"Kilos de los últimos seis meses: " + meses.map(m => `${m.etiqueta}, ${m.recibidos} recibidos y ${m.entregados} entregados`).join("; ")}>
      <div className="eje-y" aria-hidden="true"><span>{Math.round(max)}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
      <div className="zona-columnas">
        <div className="rejilla" aria-hidden="true"><i /><i /><i /></div>
        {meses.map(m => <div className="mes" key={m.clave} tabIndex={0} aria-label={`${m.etiqueta}: ${m.recibidos} kg recibidos, ${m.entregados} kg entregados`}>
          <div className="par">
            <span className="columna serie-donaciones" style={{ height: `${(m.recibidos / max) * 100}%` }} />
            <span className="columna serie-entregas" style={{ height: `${(m.entregados / max) * 100}%` }} />
          </div>
          <span className="mes-etiqueta">{m.etiqueta}</span>
        </div>)}
      </div>
    </div>
    <table className="sr-only"><caption>Kilos por mes</caption><thead><tr><th>Mes</th><th>Recibidos (kg)</th><th>Entregados (kg)</th></tr></thead>
      <tbody>{meses.map(m => <tr key={m.clave}><td>{m.etiqueta}</td><td>{m.recibidos}</td><td>{m.entregados}</td></tr>)}</tbody></table>
  </figure>;
}

export function EntregasPorOrganizacion({ organizaciones }: { organizaciones: OrganizacionEntregas[] }) {
  const max = Math.max(1, ...organizaciones.map(o => o.entregas));
  if (!organizaciones.length) return <p className="muted-copy">Todavía no hay entregas realizadas en estos seis meses.</p>;
  return <ul className="zonas">
    {organizaciones.map(o => <li key={o.nombre}>
      <span className="zona-nombre"><strong>{o.nombre}</strong> <small>{o.kg} kg</small></span>
      <span className="zona-pista"><span className="zona-barra" style={{ width: `${(o.entregas / max) * 100}%` }} /></span>
      <span className="zona-valor">{o.entregas}</span>
    </li>)}
  </ul>;
}
