import Link from "next/link";
import { exigirUsuario } from "@/lib/auth/http";
import { consultarPanel } from "@/lib/panel";
import { puedeGestionar } from "@/lib/registros/modelo";
import { AppFrame } from "@/components/app-frame";
import { Icono } from "@/components/iconos";
export const metadata = { title: "Resumen" };
export const dynamic = "force-dynamic";

function saludo() {
  const hora = Number(new Intl.DateTimeFormat("es-BO", { hour: "numeric", hourCycle: "h23", timeZone: "America/La_Paz" }).format(new Date()));
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
}

export default async function Panel() {
  const usuario = await exigirUsuario();
  const resumen = await consultarPanel(usuario);
  const nombre = usuario.nombre.split(" ")[0];
  const pendientes = resumen.porDocumentar + resumen.porRevisar + resumen.observadas;
  return <AppFrame usuario={usuario} pagina="panel">
    <div className="page-heading"><div><span className="eyebrow text-red">{usuario.rol === "administrador" ? "Vista administrativa" : "Mis registros"}</span>
      <h1>{saludo()}, {nombre}</h1>
      <p>{pendientes === 0 ? "No hay operaciones esperando documentación ni revisión." : `Hay ${pendientes} ${pendientes === 1 ? "operación que necesita" : "operaciones que necesitan"} atención.`}</p></div>
      <span className="live-label"><span className="status-dot" /> Conectado a la base</span>
    </div>

    <div className="metrics-grid">
      <Link href="/donaciones" className="metric metric-link"><span className="metric-icono rojo"><Icono nombre="donaciones" /></span>
        <span>Donaciones registradas</span><strong>{resumen.donaciones}</strong><p>Recepciones de alimentos y productos</p></Link>
      <Link href="/entregas" className="metric metric-link"><span className="metric-icono verde"><Icono nombre="entregas" /></span>
        <span>Entregas registradas</span><strong>{resumen.entregas}</strong><p>Programadas y realizadas</p></Link>
      <Link href="/alertas?grupo=por_documentar" className="metric metric-warm metric-link"><span className="metric-icono naranja"><Icono nombre="documento" /></span>
        <span>Falta documentación</span><strong>{resumen.porDocumentar}</strong><p>Operaciones sin evidencias completas</p></Link>
    </div>

    <div className="panel-columnas">
      <section className="panel-card" aria-labelledby="documentacion-title">
        <div className="section-title"><h2 id="documentacion-title">Seguimiento documental</h2></div>
        <p>Una operación se completa cuando administración valida sus datos y sus evidencias.</p>
        <Link href="/alertas?grupo=por_documentar" className="status-row status-link"><span className="state-icon amber"><Icono nombre="documento" /></span><div><strong>Por documentar</strong><p>Faltan fotografías o datos del registro.</p></div><span className="status-count">{resumen.porDocumentar}</span><Icono nombre="derecha" tamano={16} /></Link>
        <Link href="/alertas?grupo=por_revisar" className="status-row status-link"><span className="state-icon blue"><Icono nombre="revisar" /></span><div><strong>Pendientes de revisión</strong><p>Listas para la validación administrativa.</p></div><span className="status-count">{resumen.porRevisar}</span><Icono nombre="derecha" tamano={16} /></Link>
        <Link href="/alertas?grupo=observada" className="status-row status-link"><span className="state-icon rose"><Icono nombre="observada" /></span><div><strong>Con observaciones</strong><p>Hay que corregir lo que indicó administración.</p></div><span className="status-count">{resumen.observadas}</span><Icono nombre="derecha" tamano={16} /></Link>
      </section>

      <section className="panel-card accesos" aria-labelledby="accesos-title">
        <h2 id="accesos-title">Accesos rápidos</h2>
        <Link href="/donaciones/nueva"><Icono nombre="donaciones" /> Registrar una donación</Link>
        {puedeGestionar(usuario.rol) && <Link href="/entregas/nueva"><Icono nombre="entregas" /> Programar una entrega</Link>}
        <Link href="/inventario"><Icono nombre="inventario" /> Consultar el inventario</Link>
        <Link href="/informes"><Icono nombre="informes" /> Ver informes</Link>
        <Link href="/cuenta"><Icono nombre="cuenta" /> Mi cuenta y contraseña</Link>
      </section>
    </div>
  </AppFrame>;
}
