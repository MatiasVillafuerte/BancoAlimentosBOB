import Link from "next/link";
import { exigirUsuario } from "@/lib/auth/http";
import { consultarPanel } from "@/lib/panel";
import { puedeGestionar } from "@/lib/registros/modelo";
import { fechaVisible } from "@/lib/formato";
import { AppFrame } from "@/components/app-frame";
import { Icono } from "@/components/iconos";
import { BarraEstados, BarrasZonas, GraficoActividad } from "@/components/panel/graficos";
export const metadata = { title: "Resumen" };
export const dynamic = "force-dynamic";

function saludo() {
  const hora = Number(new Intl.DateTimeFormat("es-BO", { hour: "numeric", hourCycle: "h23", timeZone: "America/La_Paz" }).format(new Date()));
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
}
const numero = (n: number) => new Intl.NumberFormat("es-BO").format(n);

export default async function Panel() {
  const usuario = await exigirUsuario();
  const r = await consultarPanel(usuario);
  const nombre = usuario.nombre.split(" ")[0];
  const pendientes = r.porDocumentar + r.porRevisar + r.observadas;
  const [anterior, actual] = r.actividad.slice(-2);
  const cambio = actual.donaciones - anterior.donaciones;

  return <AppFrame usuario={usuario} pagina="panel">
    <div className="page-heading"><div><span className="eyebrow text-red">{usuario.rol === "administrador" ? "Vista administrativa" : "Mis registros"}</span>
      <h1>{saludo()}, {nombre}</h1>
      <p>{pendientes === 0 ? "No hay operaciones esperando documentación ni revisión." : `${pendientes} ${pendientes === 1 ? "operación necesita" : "operaciones necesitan"} documentación o revisión.`}</p></div>
      <div className="heading-acciones">
        {puedeGestionar(usuario.rol) && <Link className="button button-secondary" href="/entregas/nueva"><Icono nombre="entregas" tamano={18} /> Programar entrega</Link>}
        <Link className="button button-secondary" href="/inventario"><Icono nombre="inventario" tamano={18} /> Ver inventario</Link>
      </div>
    </div>

    {r.vencidosConSaldo > 0 && <Link href="/inventario?estado=vencido" className="aviso-panel">
      <span className="state-icon rose"><Icono nombre="alertas" /></span>
      <div><strong>{r.vencidosConSaldo} {r.vencidosConSaldo === 1 ? "lote vencido sigue" : "lotes vencidos siguen"} con saldo en bodega</strong>
        <p>Revísalos para registrar la merma o el descarte que corresponda.</p></div>
      <Icono nombre="derecha" tamano={16} /></Link>}

    <div className="kpis">
      <Link href="/donaciones" className="kpi">
        <span className="kpi-cabecera"><span className="metric-icono rojo"><Icono nombre="donaciones" /></span>Donaciones registradas</span>
        <strong>{numero(r.donaciones)}</strong>
        <span className="kpi-pie">{actual.donaciones} en {actual.etiqueta}
          {cambio !== 0 && <em className={cambio > 0 ? "sube" : "baja"}>{cambio > 0 ? "▲" : "▼"} {Math.abs(cambio)} vs {anterior.etiqueta}</em>}</span>
      </Link>
      <Link href="/entregas" className="kpi">
        <span className="kpi-cabecera"><span className="metric-icono verde"><Icono nombre="entregas" /></span>Entregas registradas</span>
        <strong>{numero(r.entregas)}</strong>
        <span className="kpi-pie">{r.programadas} {r.programadas === 1 ? "programada" : "programadas"} con reserva</span>
      </Link>
      <Link href="/inventario" className="kpi">
        <span className="kpi-cabecera"><span className="metric-icono naranja"><Icono nombre="inventario" /></span>Lotes con saldo</span>
        <strong>{numero(r.lotesConSaldo)}</strong>
        <span className="kpi-pie">{r.porVencerTotal > 0 ? <em className="alerta">{r.porVencerTotal} vencen en 30 días</em> : "Ninguno vence en 30 días"}</span>
      </Link>
      <Link href="/informes" className="kpi">
        <span className="kpi-cabecera"><span className="metric-icono azul"><Icono nombre="usuarios" /></span>Atenciones registradas</span>
        <strong>{numero(r.atenciones)}</strong>
        <span className="kpi-pie">{r.organizaciones} organizaciones activas</span>
      </Link>
    </div>

    <div className="tablero">
      <section className="panel-card tablero-ancho" aria-labelledby="actividad-title">
        <div className="section-title"><div><h2 id="actividad-title">Actividad de los últimos seis meses</h2>
          <p className="section-sub">Recepciones por fecha de llegada y entregas por fecha de salida.</p></div>
          <Link className="enlace-suave" href="/informes">Ver informes</Link></div>
        <GraficoActividad datos={r.actividad} />
      </section>

      <section className="panel-card" aria-labelledby="estado-title">
        <div className="section-title"><div><h2 id="estado-title">Estado documental</h2>
          <p className="section-sub">Donaciones y entregas según su revisión.</p></div></div>
        <BarraEstados segmentos={[
          { nombre: "Por documentar", valor: r.porDocumentar, clase: "seg-documentar" },
          { nombre: "Por revisar", valor: r.porRevisar, clase: "seg-revisar" },
          { nombre: "Con observaciones", valor: r.observadas, clase: "seg-observada" },
          { nombre: "Completadas", valor: r.completadas, clase: "seg-completada" }
        ]} />
        <Link className="button button-secondary button-full" href="/alertas">Atender pendientes <Icono nombre="derecha" tamano={16} /></Link>
      </section>

      <section className="panel-card tablero-ancho" aria-labelledby="vencer-title">
        <div className="section-title"><div><h2 id="vencer-title">Próximos vencimientos</h2>
          <p className="section-sub">Lotes con saldo que vencen en los próximos 30 días. Salen primero (FEFO).</p></div>
          <Link className="enlace-suave" href="/inventario?modo=fefo">Sugerencias FEFO</Link></div>
        {r.porVencer.length === 0 ? <div className="vacio-panel"><Icono nombre="inventario" /><p>No hay lotes por vencer en los próximos 30 días.</p></div> :
          <div className="table-scroll"><table className="operations-table">
            <thead><tr><th>Lote / producto</th><th>Zona</th><th>En bodega</th><th>Vence</th><th>Plazo</th></tr></thead>
            <tbody>{r.porVencer.map(l => <tr key={l.id}>
              <td><Link className="record-link" href={`/inventario/${l.id}`}>{l.codigo}</Link><small>{l.producto}</small></td>
              <td>{l.zona}</td><td>{numero(l.enBodega)} {l.unidad}</td><td>{fechaVisible(l.vence)}</td>
              <td><span className={`operation-badge ${l.dias <= 7 ? "rose" : "amber"}`}>{l.dias <= 1 ? "Mañana" : `${l.dias} días`}</span></td>
            </tr>)}</tbody></table></div>}
      </section>

      <section className="panel-card" aria-labelledby="zonas-title">
        <div className="section-title"><div><h2 id="zonas-title">Lotes por zona</h2>
          <p className="section-sub">Lotes aptos con saldo en cada zona de bodega.</p></div></div>
        <BarrasZonas zonas={r.zonas} />
      </section>
    </div>
  </AppFrame>;
}
