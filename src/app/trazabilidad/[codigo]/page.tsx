import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth/http";
import { consultasInformes } from "@/lib/informes/http";
import { AppFrame } from "@/components/app-frame";
import { ETIQUETAS_TRANSPORTE } from "@/lib/inventario/modelo";
import { ServicioRecorridos } from "@/lib/recorridos/servicio";
import { obtenerBase } from "@/lib/db";
import { MapaRecorrido } from "@/components/recorridos/mapa";
import { cantidadVisible as n, fechaVisible, EstadoOperacion } from "@/components/operaciones/presentacion";
export const dynamic = "force-dynamic";
export const metadata = { title: "Trazabilidad" };
/** Mide cuánto tarda una consulta en el servidor (fuera del componente, para que el render siga siendo puro). */
async function cronometrar<T>(consulta: () => Promise<T>) {
  const inicio = performance.now(), valor = await consulta();
  return { valor, ms: performance.now() - inicio };
}
export default async function Trazabilidad({ params }: { params: Promise<{ codigo: string }> }) {
  const u = await exigirUsuario();
  if (u.rol === "voluntario") notFound();
  const consultas = await consultasInformes(), codigo = decodeURIComponent((await params).codigo).toUpperCase();
  const { valor: r, ms: milisegundos } = await cronometrar(() => consultas.trazabilidad(u, codigo));
  if (!r) notFound();
  // Se repite con la versión anterior (varias consultas) solo para comparar los tiempos.
  const { ms: msPasos } = await cronometrar(() => consultas.trazabilidadPorPasos(u, codigo));
  const recorrido = await new ServicioRecorridos(await obtenerBase()).leer(u, r.id).catch(() => null);
  return <AppFrame usuario={u} pagina="trazabilidad"><Link className="back-link" href={`/entregas/${r.id}`}>← Volver al expediente y sus evidencias</Link>
    <div className="page-heading record-heading"><div><span className="eyebrow text-red">Del origen a la entrega</span><h1>Trazabilidad de <mark className="resalte codigo">{r.codigo}</mark></h1>
      <p>{r.organizacion} · {r.fecha ? fechaVisible(r.fecha, true) : "Sin salida física registrada"}</p></div><EstadoOperacion estado={r.estado} /></div>
    <ol className="seguimiento" aria-label="Recorrido del alimento">
      {[
        { n: "01", t: "Donante", d: r.lineas.find(l => l.donacion)?.donacion?.donante || "Sin origen visible", ok: r.lineas.some(l => l.donacion) },
        { n: "02", t: "Bodega", d: `${r.lineas.filter(l => l.lote).length} ${r.lineas.filter(l => l.lote).length === 1 ? "lote" : "lotes"}`, ok: r.lineas.some(l => l.lote) },
        { n: "03", t: "Transporte", d: r.llegada.transporte?.placa || (r.fecha ? "Salió de bodega" : "Pendiente"), ok: Boolean(r.fecha || r.llegada.transporte) },
        { n: "04", t: "Organización", d: r.llegada.recibidoPor ? `Recibió ${r.llegada.recibidoPor}` : r.organizacion, ok: Boolean(r.llegada.recibidoPor || r.llegada.firma) }
      ].map(p => <li key={p.n} className={p.ok ? "hecho" : "pendiente"}><span className="seguimiento-n">{p.n}</span><strong>{p.t}</strong><small>{p.d}</small></li>)}
    </ol>
    <p>Recorre cada lote desde la donación que lo originó. Abre los expedientes para consultar responsables, documentos e historial.</p>
    {r.lineas.map((l, i) => <section className="panel-card record-card documento-seccion" key={l.lote?.id || i}>
      <h2>{l.lote?.producto || "Lote sin registro"}</h2>
      <ol className="traza-pasos">
        <li><strong>1. Donante y convenio</strong>{l.donacion ? <><p>{l.donacion.donante}</p><p>{l.donacion.convenio ? <Link href={`/convenios/${l.donacion.convenio.id}`}>
          {l.donacion.convenio.codigo} · versión {l.donacion.convenio.version}</Link> : l.donacion.convenioPendiente ? "Referencia de convenio no resuelta" : "Sin convenio asociado"}</p></> : <p>El origen no está disponible para esta cuenta o falta en el registro.</p>}</li>
        <li><strong>2. Recepción</strong>{l.donacion ? <><p><Link href={`/donaciones/${l.donacion.id}`}>{l.donacion.codigo}</Link></p>
          <p>{fechaVisible(l.donacion.fecha)}</p><EstadoOperacion estado={l.donacion.estado} /></> : <p>Solicita a administración revisar la recepción de origen.</p>}</li>
        <li><strong>3. Lote en bodega</strong>{l.lote ? <><p><Link href={`/inventario/${l.lote.id}`}>{l.lote.codigo}</Link></p><p>Zona {l.lote.zona}</p>
          <p>Consulta su saldo, reservas y movimientos.</p></> : <p>No se encontró el lote referenciado.</p>}</li>
        <li><strong>4. Distribución</strong><p>Programada: {n(l.programada ?? null, l.unidad)}</p>
          <p>Salida original: {n(l.salidaRegistrada, l.unidad)}</p>{l.cantidades ? <><p>Corregida: {n(l.cantidades.corregida, l.unidad)}</p>
          <p>Devuelta: {n(l.cantidades.devuelta, l.unidad)}</p><p>Neta: {n(l.cantidades.neta, l.unidad)}</p></> : <p>{r.fecha && l.salidaRegistrada !== 0 ? "Movimiento original no disponible." : "Sin movimiento de salida para este lote."}</p>}</li>
      </ol></section>)}
    <section className="panel-card record-card documento-seccion">
      <h2>Salida y llegada</h2>
      <p className="record-note">Desde la bodega hasta las manos de quien recibió, con el vehículo usado y la firma de conformidad.</p>
      <ol className="ruta-llegada">
        <li><span className="ruta-punto" aria-hidden="true">1</span><strong>Bodega BAB</strong>
          <p>{r.lineas.map(l => l.lote?.codigo).filter(Boolean).join(", ") || "Sin lotes"}</p>
          <p>Salida: {r.fecha ? fechaVisible(r.fecha, true) : "pendiente"}</p></li>
        <li><span className="ruta-punto" aria-hidden="true">2</span><strong>Transporte</strong>
          {r.llegada.transporte ? <><p>{ETIQUETAS_TRANSPORTE[r.llegada.transporte.tipo] || r.llegada.transporte.tipo}</p>
            {r.llegada.transporte.placa && <p><span className="placa-bolivia">{r.llegada.transporte.placa}</span></p>}
            {r.llegada.transporte.conductor && <p>Conductor: {r.llegada.transporte.conductor}</p>}</>
            : <p>{r.fecha ? "No se registró (entrega anterior a este control)." : "Se registrará al confirmar la entrega."}</p>}</li>
        <li><span className="ruta-punto" aria-hidden="true">3</span><strong>{r.organizacion}</strong>
          <p>{r.llegada.lugar || "Lugar sin registro"}</p>
          <p>Recibió: {r.llegada.recibidoPor || "pendiente"}</p>
          {r.llegada.firma ? <p className="ruta-firmada">Firmó {r.llegada.firma.firmante}{r.llegada.firma.fecha ? ` · ${fechaVisible(r.llegada.firma.fecha, true)}` : ""}</p>
            : r.fecha ? <p>Sin firma registrada.</p> : null}</li>
      </ol>
      {recorrido && recorrido.puntos.length > 0 && <div className="traza-mapa"><h3>Calles por donde pasó</h3>
        <p className="record-note">{(recorrido.metros / 1000).toFixed(1).replace(".", ",")} km · {recorrido.puntos.length} puntos GPS{recorrido.responsable ? ` · grabado por ${recorrido.responsable}` : ""}{recorrido.estado === "en_curso" ? " · viaje en curso" : ""}</p>
        <MapaRecorrido puntos={recorrido.puntos} etiquetaInicio="Bodega" etiquetaFin={r.organizacion} /></div>}
      {r.llegada.firma && /* eslint-disable-next-line @next/next/no-img-element */
        <figure className="firma-registrada"><img src={`/api/entregas/${r.id}/firma`} alt={`Firma de ${r.llegada.firma.firmante}`} /></figure>}
    </section>
    <section className="panel-card traza-tiempo" aria-label="Tiempo de la consulta">
      <div><span className="traza-ms">{milisegundos < 10 ? milisegundos.toFixed(1).replace(".", ",") : Math.round(milisegundos)} ms</span>
        <p><strong>Tiempo de la consulta.</strong> Reconstruir este recorrido (entrega → {r.lineas.length} {r.lineas.length === 1 ? "lote" : "lotes"} → donaciones → convenios → movimientos y correcciones) tardó esto en el servidor, en una transacción de lectura contra MongoDB Atlas.</p></div>
      <p className="traza-comparacion">Comparación: consulta única <strong>{Math.round(milisegundos)} ms</strong> · consultas paso a paso <strong>{Math.round(msPasos)} ms</strong>
        {msPasos > milisegundos ? ` (${(msPasos / milisegundos).toFixed(1).replace(".", ",")} veces más rápida)` : ""}</p>
      <Link className="record-link" href="/trazabilidad">Buscar otra entrega</Link>
    </section>
    <p className="record-note">La trazabilidad respeta los permisos de cada expediente. Las cantidades netas incluyen correcciones y devoluciones registradas hasta esta consulta.</p>
  </AppFrame>;
}
