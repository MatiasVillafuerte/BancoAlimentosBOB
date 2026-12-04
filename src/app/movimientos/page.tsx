import Link from "next/link";
import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame } from "@/components/app-frame";
import { historialMovimientos, leerFiltrosHistorial, type FiltrosHistorial } from "@/lib/inventario/historial";
import { ETIQUETAS_MOVIMIENTO } from "@/lib/inventario/modelo";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { fechaVisible } from "@/components/operaciones/presentacion";
import type { ParametrosPagina } from "@/components/operaciones/lista";
export const dynamic = "force-dynamic";
export const metadata = { title: "Movimientos" };
export default async function Movimientos({ searchParams }: { searchParams: ParametrosPagina }) {
  const usuario = await exigirUsuario(), entrada = await searchParams, params = new URLSearchParams();
  for (const [k, v] of Object.entries(entrada)) for (const valor of Array.isArray(v) ? v : v === undefined ? [] : [v]) if (valor !== "") params.append(k, valor);
  let f: FiltrosHistorial = { lote: "", tipo: "", mes: "", pagina: 1 }, r = null, error = "";
  try { f = leerFiltrosHistorial(params); r = await historialMovimientos(f); } catch (e) { if (e instanceof ErrorRegistro) error = e.message; else throw e; }
  const url = (pagina: number) => `/movimientos?${new URLSearchParams({ ...Object.fromEntries(params), pagina: String(pagina) })}`;
  return <AppFrame usuario={usuario} pagina="movimientos">
    <div className="page-heading"><div><span className="eyebrow text-red">Kardex de bodega</span><h1><mark className="resalte">Movimientos</mark> de inventario</h1>
      <p>Cada entrada o salida de un lote queda registrada. El historial no se borra ni se edita: un error se corrige con un movimiento compensatorio que apunta al original.</p></div></div>
    {error && <p className="form-error" role="alert">{error} <Link href="/movimientos">Restablecer filtros</Link></p>}
    <section className="panel-card operation-list"><form action="/movimientos" className="operation-filters inventario-filtros">
      <div><label htmlFor="lote">Lote</label><input id="lote" name="lote" placeholder="Ej.: L-0012" maxLength={40} defaultValue={f.lote} /></div>
      <div><label htmlFor="tipo">Tipo</label><select id="tipo" name="tipo" defaultValue={f.tipo}><option value="">Todos los tipos</option>
        {Object.entries(ETIQUETAS_MOVIMIENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label htmlFor="mes">Mes</label><input id="mes" name="mes" type="month" defaultValue={f.mes} /></div>
      <button className="button" type="submit">Filtrar</button></form>
      {r && <><div className="list-summary"><strong>{r.total} movimientos</strong><span>Del más reciente al más antiguo</span></div>
        {r.registros.length ? <div className="table-scroll" role="region" aria-label="Movimientos" tabIndex={0}><table className="operations-table tabla-tarjetas"><thead><tr>
          <th scope="col">Fecha</th><th scope="col">Tipo</th><th scope="col">Lote</th><th scope="col" className="num">Cantidad</th><th scope="col">Responsable</th><th scope="col">Motivo / referencia</th></tr></thead>
          <tbody>{r.registros.map(m => <tr key={m.id}><td data-label="Fecha">{fechaVisible(m.fecha)}</td>
            <td data-label="Tipo"><span className={`operation-badge ${m.signo > 0 ? "green" : m.tipo === "entrega" ? "blue" : "rose"}`}>{m.etiqueta}</span>{m.corrige && <small>Corrige un movimiento anterior</small>}</td>
            <td data-label="Lote">{m.loteId ? <Link className="record-link codigo" href={`/inventario/${m.loteId}`}>{m.lote}</Link> : m.lote}<small>{m.producto}</small></td>
            <td data-label="Cantidad" className={`num movimiento-${m.signo > 0 ? "entra" : "sale"}`}>{m.signo > 0 ? "+" : "−"}{m.cantidad} {m.unidad}</td>
            <td data-label="Responsable">{m.responsable}</td>
            <td data-label="Referencia">{m.entrega ? <Link className="record-link codigo" href={`/entregas/${m.entrega.id}`}>{m.entrega.codigo || "Entrega"}</Link> : null}{m.motivo && !(m.entrega && m.motivo.startsWith("Entrega ")) && <small>{m.motivo}</small>}</td></tr>)}</tbody></table></div>
          : <div className="operation-empty"><h2>No hay movimientos con estos filtros</h2><p>Prueba con otro mes o tipo.</p></div>}
        {r.paginas > 1 && <nav className="operation-pagination" aria-label="Páginas"><span>Página {r.pagina} de {r.paginas}</span><div>
          {r.pagina > 1 && <Link href={url(r.pagina - 1)}>← Anterior</Link>}{r.pagina < r.paginas && <Link href={url(r.pagina + 1)}>Siguiente →</Link>}</div></nav>}</>}
    </section></AppFrame>;
}
