import Link from "next/link";
import { exigirUsuario } from "@/lib/auth/http";
import { consultarPanel } from "@/lib/panel";
import { fechaVisible } from "@/lib/formato";
import { AppFrame } from "@/components/app-frame";
import { Icono } from "@/components/iconos";
import { AnillosProgreso, AreaActividad, AreaPolar, Dona, LineaTiempo, Medidor } from "@/components/panel/visuales";
import { Contador } from "@/components/panel/contador";
import { AlertaVencimientos } from "@/components/alerta-vencimientos";
import { MiDia } from "@/components/mi-dia";
import { ActividadReciente, EtapasBab } from "@/components/panel/etapas";
import { ImagenProducto } from "@/components/inventario/imagen-producto";
const ETIQUETA_ROL = { administrador: "Administración · control y revisión", coordinador: "Coordinación · planificación de entregas", voluntario: "Voluntariado · tu trabajo de hoy" };
export const metadata = { title: "Resumen" };
export const dynamic = "force-dynamic";

function saludo() {
  const hora = Number(new Intl.DateTimeFormat("es-BO", { hour: "numeric", hourCycle: "h23", timeZone: "America/La_Paz" }).format(new Date()));
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
}
const numero = (n: number) => new Intl.NumberFormat("es-BO").format(n);
const COLORES_ZONA = ["#f2b33d", "#c02126", "#1e5fa8", "#6b5ca5"];
const COLORES_CATEGORIA = ["#1e5fa8", "#c02126", "#f2b33d", "#1f8a5b", "#6b5ca5", "#8a5a00"];
const CATEGORIAS: Record<string, string> = { "lácteo": "Lácteos", fresco: "Frescos", "no perecedero": "No perecederos", limpieza: "Limpieza", otro: "Otros" };

export default async function Panel() {
  const usuario = await exigirUsuario();
  const r = await consultarPanel(usuario);
  const nombre = usuario.nombre.split(" ")[0];
  const pendientes = r.porDocumentar + r.porRevisar + r.observadas;
  const totalOps = pendientes + r.completadas;
  const [anterior, actual] = r.actividad.slice(-2);
  // Quien ve las tarjetas de indicadores no necesita las mismas cifras repetidas en la portada ni en las etapas.
  const conKpis = usuario.rol !== "voluntario";

  return <AppFrame usuario={usuario} pagina="panel">
    <section className="panel-hero" aria-labelledby="saludo">
      <div className="hero-texto"><span className="hero-etiqueta">{ETIQUETA_ROL[usuario.rol]}</span>
        <h1 id="saludo">{saludo()}, <mark className="resalte maiz">{nombre}</mark></h1>
        <p>{pendientes === 0 ? "No hay operaciones esperando documentación ni revisión." : `${pendientes} ${pendientes === 1 ? "operación necesita" : "operaciones necesitan"} documentación o revisión.`}</p>
        <div className="hero-acciones">
          {usuario.rol === "administrador" ? <>
            <Link className="button hero-boton" href="/alertas?grupo=por_revisar"><Icono nombre="revisar" tamano={18} /> Revisar expedientes</Link>
            <Link className="button hero-boton-claro" href="/usuarios"><Icono nombre="usuarios" tamano={18} /> Gestionar equipo</Link></>
          : usuario.rol === "coordinador" ? <>
            <Link className="button hero-boton" href="/entregas/nueva"><Icono nombre="entregas" tamano={18} /> Programar entrega</Link>
            <Link className="button hero-boton-claro" href="/inventario?modo=fefo"><Icono nombre="inventario" tamano={18} /> Lotes que salen primero</Link></>
          : <>
            <Link className="button hero-boton" href="/donaciones/nueva"><Icono nombre="donaciones" tamano={18} /> Registrar donación</Link>
            <Link className="button hero-boton-claro" href="/entregas?estado=programada"><Icono nombre="entregas" tamano={18} /> Mis entregas</Link></>}
        </div></div>
      <dl className={conKpis ? "hero-mes hero-mes-solo" : "hero-mes"}>
        <div><dt>Pendientes</dt><dd><Contador valor={pendientes} /></dd></div>
        {!conKpis && <><div><dt>Vencen en 30 días</dt><dd><Contador valor={r.porVencerTotal} /></dd></div>
        <div><dt>Organizaciones</dt><dd><Contador valor={r.organizaciones} /></dd></div></>}
      </dl>
      <span className="aguayo hero-aguayo" aria-hidden="true" />
    </section>

    <EtapasBab etapas={[
      { titulo: "Recolectar", detalle: "Donaciones del mes", valor: actual.donaciones, unidad: actual.donaciones === 1 ? "donación" : "donaciones", enlace: "/donaciones" },
      { titulo: "Seleccionar", detalle: "Lotes en bodega", ...(conKpis ? {} : { valor: r.lotesConSaldo, unidad: r.lotesConSaldo === 1 ? "lote" : "lotes" }), enlace: "/inventario" },
      { titulo: "Distribuir", detalle: "Entregas del mes", valor: actual.entregas, unidad: actual.entregas === 1 ? "entrega" : "entregas", enlace: "/entregas" },
      { titulo: "Acompañar", detalle: "Atenciones registradas", ...(conKpis ? {} : { valor: r.atenciones, unidad: "atenciones" }), enlace: "/catalogos/organizaciones" },
      { titulo: "Informar", detalle: "Expedientes completos", valor: r.completadas, unidad: "completos", enlace: usuario.rol === "voluntario" ? "/entregas" : "/informes" }
    ]} />

    <MiDia usuario={usuario} />

    {r.vencidosConSaldo > 0 && <Link href="/inventario?estado=vencido" className="aviso-panel">
      <span className="state-icon rose"><Icono nombre="alertas" /></span>
      <div><strong>{r.vencidosConSaldo} {r.vencidosConSaldo === 1 ? "lote vencido sigue" : "lotes vencidos siguen"} con saldo en bodega</strong>
        <p>Revísalos para registrar la merma o el descarte que corresponda.</p></div>
      <Icono nombre="derecha" tamano={16} /></Link>}

    {usuario.rol !== "voluntario" && <div className="kpis">
      <Link href="/donaciones" className="kpi kpi-rojo">
        <span className="kpi-cabecera"><span className="metric-icono rojo"><Icono nombre="donaciones" /></span>Donaciones registradas</span>
        <strong><Contador valor={r.donaciones} /></strong>
        <span className="kpi-pie">{actual.donaciones} este mes · {anterior.donaciones} en {anterior.etiqueta}</span>
      </Link>
      <Link href="/entregas" className="kpi kpi-verde">
        <span className="kpi-cabecera"><span className="metric-icono verde"><Icono nombre="entregas" /></span>Entregas registradas</span>
        <strong><Contador valor={r.entregas} /></strong>
        <span className="kpi-pie">{r.programadas} {r.programadas === 1 ? "programada" : "programadas"} con reserva</span>
      </Link>
      <Link href="/inventario" className="kpi kpi-maiz">
        <span className="kpi-cabecera"><span className="metric-icono naranja"><Icono nombre="inventario" /></span>Lotes con saldo</span>
        <strong><Contador valor={r.lotesConSaldo} /></strong>
        <span className="kpi-pie">{r.porVencerTotal > 0 ? <em className="alerta">{r.porVencerTotal} vencen en 30 días</em> : "Ninguno vence en 30 días"}</span>
      </Link>
      <Link href="/informes" className="kpi kpi-azul">
        <span className="kpi-cabecera"><span className="metric-icono azul"><Icono nombre="usuarios" /></span>Atenciones registradas</span>
        <strong><Contador valor={r.atenciones} /></strong>
        <span className="kpi-pie">{r.organizaciones} organizaciones activas</span>
      </Link>
    </div>}

    <AlertaVencimientos usuario={usuario} />

    {usuario.rol !== "voluntario" && <div className="tablero">
      <section className="panel-card tablero-ancho" aria-labelledby="metas-title">
        <div className="section-title"><div><h2 id="metas-title">Cómo vamos</h2>
          <p className="section-sub">Tres metas del banco en un vistazo: cuánto se completó de cada una.</p></div></div>
        <AnillosProgreso metas={[
          { titulo: "Expedientes completos", valor: r.completadas, total: totalOps, color: "#1f8a5b", detalle: "Aprobados con su evidencia" },
          { titulo: "Lotes con saldo", valor: r.lotesConSaldo, total: r.lotesTotal, color: "#e8952a", detalle: "Todavía se pueden entregar" },
          { titulo: "Entregas realizadas", valor: r.entregasRealizadas, total: r.entregas, color: "#c02126", detalle: `${r.programadas} siguen programadas` },
        ]} />
      </section>

      <section className="panel-card" aria-labelledby="medidor-title">
        <div className="section-title"><div><h2 id="medidor-title">Avance documental</h2>
          <p className="section-sub">Operaciones aprobadas por administración.</p></div></div>
        <Medidor valor={r.completadas} total={totalOps} etiqueta="expedientes aprobados" />
        <Link className="button button-secondary button-full" href="/alertas">Atender pendientes <Icono nombre="derecha" tamano={16} /></Link>
      </section>

      <section className="panel-card tablero-ancho" aria-labelledby="actividad-title">
        <div className="section-title"><div><h2 id="actividad-title">Llegadas y salidas</h2>
          <p className="section-sub">Donaciones recibidas y entregas realizadas en los últimos seis meses.</p></div>
          <Link className="enlace-suave" href="/informes">Ver informes</Link></div>
        <AreaActividad datos={r.actividad} />
      </section>

      <section className="panel-card" aria-labelledby="zonas-title">
        <div className="section-title"><div><h2 id="zonas-title">Lotes por zona</h2>
          <p className="section-sub">Lotes aptos con saldo en cada zona de bodega.</p></div></div>
        <Dona unidad="lotes" porciones={r.zonas.map((z, i) => ({ nombre: `${z.id} ${z.nombre}`, valor: z.lotes, color: COLORES_ZONA[i] }))} />
      </section>

      <section className="panel-card tablero-ancho" aria-labelledby="linea-title">
        <div className="section-title"><div><h2 id="linea-title">Línea de tiempo</h2>
          <p className="section-sub">Cada punto es una operación de los últimos 90 días. Tócalo para abrir su expediente.</p></div></div>
        <LineaTiempo {...r.linea} />
      </section>

      <section className="panel-card" aria-labelledby="categorias-title">
        <div className="section-title"><div><h2 id="categorias-title">Lotes por categoría</h2>
          <p className="section-sub">Cada porción crece según cuántos lotes hay.</p></div></div>
        <AreaPolar porciones={r.categorias.map((c, i) => ({ nombre: CATEGORIAS[c.nombre] || c.nombre, valor: c.lotes, color: COLORES_CATEGORIA[i % COLORES_CATEGORIA.length] }))} />
      </section>

      <section className="panel-card tablero-completo" aria-labelledby="vencer-title">
        <div className="section-title"><div><h2 id="vencer-title">Próximos vencimientos</h2>
          <p className="section-sub">Lotes con saldo que vencen en los próximos 30 días. Salen primero (FEFO).</p></div>
          <Link className="enlace-suave" href="/inventario?modo=fefo">Sugerencias FEFO</Link></div>
        {r.porVencer.length === 0 ? <div className="vacio-panel"><Icono nombre="inventario" /><p>No hay lotes por vencer en los próximos 30 días.</p></div> :
          <div className="table-scroll"><table className="operations-table">
            <thead><tr><th>Lote / producto</th><th>Zona</th><th>En bodega</th><th>Vence</th><th>Días restantes</th></tr></thead>
            <tbody>{r.porVencer.map(l => <tr key={l.id}>
              <td><span className="producto-con-imagen"><ImagenProducto producto={l.producto} categoria={l.categoria} tamano={34} /><span><Link className="record-link codigo" href={`/inventario/${l.id}`}>{l.codigo}</Link><small>{l.producto}</small></span></span></td>
              <td>{l.zona}</td><td>{numero(l.enBodega)} {l.unidad}</td><td>{fechaVisible(l.vence)}</td>
              <td><span className="barra-dias"><span className={l.dias <= 7 ? "rojo" : l.dias <= 14 ? "naranja" : "verde"} style={{ width: `${Math.max(6, Math.min(100, l.dias / 30 * 100))}%` }} /></span>
                <strong className="barra-dias-texto">{l.dias <= 1 ? "Mañana" : `${l.dias} días`}</strong></td>
            </tr>)}</tbody></table></div>}
      </section>

    </div>}

    <ActividadReciente usuario={usuario} />
  </AppFrame>;
}
