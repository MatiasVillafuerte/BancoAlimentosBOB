// Gráficos del informe: kilos por mes y entregas por organización.
export type MesKilos = { clave: string; etiqueta: string; recibidos: number; entregados: number; atenciones: number; entregas: number };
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

/** Impacto de los últimos seis meses: el dato manda (kilos y personas), con las atenciones de cada mes debajo. */
export function ImpactoMensual({ meses }: { meses: MesKilos[] }) {
  const suma = (k: "recibidos" | "entregados" | "atenciones" | "entregas") => meses.reduce((t, m) => t + m[k], 0);
  const recibidos = suma("recibidos"), entregados = suma("entregados"), atenciones = suma("atenciones"), entregas = suma("entregas");
  const fmt = (v: number) => new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1 }).format(v);
  const max = Math.max(1, ...meses.map(m => m.atenciones));
  const cifras = [
    { etiqueta: "Kilos recibidos", valor: fmt(recibidos), unidad: "kg", tono: "rojo" },
    { etiqueta: "Kilos entregados", valor: fmt(entregados), unidad: "kg", tono: "verde" },
    { etiqueta: "Atenciones", valor: fmt(atenciones), unidad: "personas", tono: "maiz" },
    { etiqueta: "Kilos por atención", valor: atenciones && entregados ? fmt(entregados / atenciones) : "—", unidad: atenciones && entregados ? "kg" : "sin peso", tono: "lago" }
  ];
  return <div className="impacto">
    <dl className="impacto-cifras">{cifras.map(c => <div key={c.etiqueta} className={`impacto-${c.tono}`}><dt>{c.etiqueta}</dt><dd>{c.valor} <small>{c.unidad}</small></dd></div>)}</dl>
    <div className="impacto-meses" role="img" aria-label={"Atenciones por mes: " + meses.map(m => `${m.etiqueta}, ${m.atenciones}`).join("; ")}>
      {meses.map(m => <div key={m.clave} className="impacto-mes"><span className="impacto-valor">{fmt(m.atenciones)}</span>
        <span className="impacto-barra"><i style={{ height: `${(m.atenciones / max) * 100}%` }} /></span><span className="impacto-etiqueta">{m.etiqueta}</span></div>)}
    </div>
    <p className="record-note">{entregas} {entregas === 1 ? "entrega realizada" : "entregas realizadas"} en seis meses. Las atenciones son participaciones: una persona puede estar en varias entregas. Solo se suman pesos registrados.</p>
  </div>;
}
