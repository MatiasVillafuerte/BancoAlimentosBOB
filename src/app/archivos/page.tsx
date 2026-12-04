import Link from "next/link";
import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame } from "@/components/app-frame";
import { galeria, leerFiltrosGaleria, type FiltrosGaleria } from "@/lib/documentos/galeria";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { fechaVisible } from "@/components/operaciones/presentacion";
import type { ParametrosPagina } from "@/components/operaciones/lista";
export const dynamic = "force-dynamic";
export const metadata = { title: "Archivos" };
const ENTIDAD = { donaciones: "Donación", entregas: "Entrega", convenios: "Convenio" } as Record<string, string>;
const tam = (b: number) => b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`;
export default async function Archivos({ searchParams }: { searchParams: ParametrosPagina }) {
  const usuario = await exigirUsuario(), entrada = await searchParams, params = new URLSearchParams();
  for (const [k, v] of Object.entries(entrada)) for (const valor of Array.isArray(v) ? v : v === undefined ? [] : [v]) if (valor !== "") params.append(k, valor);
  let f: FiltrosGaleria = { tipo: "", entidad: "", pagina: 1 }, r = null, error = "";
  try { f = leerFiltrosGaleria(params); r = await galeria(usuario, f); } catch (e) { if (e instanceof ErrorRegistro) error = e.message; else throw e; }
  const enlace = (cambios: Record<string, string>) => { const p = new URLSearchParams({ ...Object.fromEntries(params), ...cambios }); p.delete("pagina");
    for (const [k, v] of [...p]) if (!v) p.delete(k); const q = p.toString(); return `/archivos${q ? `?${q}` : ""}`; };
  const filtros: [string, Record<string, string>, boolean][] = [["Todos", { tipo: "", entidad: "" }, !f.tipo && !f.entidad], ["Fotos", { tipo: "foto", entidad: "" }, f.tipo === "foto"],
    ["Videos", { tipo: "video", entidad: "" }, f.tipo === "video"], ["PDF", { tipo: "pdf", entidad: "" }, f.tipo === "pdf" && !f.entidad], ["De donaciones", { entidad: "donaciones", tipo: "" }, f.entidad === "donaciones"],
    ["De entregas", { entidad: "entregas", tipo: "" }, f.entidad === "entregas"], ["Convenios", { entidad: "convenios", tipo: "" }, f.entidad === "convenios"]];
  return <AppFrame usuario={usuario} pagina="archivos">
    <div className="page-heading"><div><span className="eyebrow text-red">Evidencias en GridFS</span><h1><mark className="resalte">Archivos</mark></h1>
      <p>Fotos, videos, actas y convenios en PDF, cada uno vinculado a su donación, entrega o convenio. Para subir uno nuevo, abre su expediente.</p></div>
      <Link className="button button-secondary" href="/busqueda">Buscar por foto</Link></div>
    <section className="panel-card subir-guia" aria-label="Cómo subir una evidencia">
      <div><strong>¿Cómo subo una evidencia?</strong>
        <p>Abre la donación o la entrega y, en «Añadir una evidencia», elige el archivo.</p>
        <ul className="subir-tipos"><li><b>Foto</b> JPG, PNG o WebP · hasta 10 MB</li><li><b>Video</b> MP4, MOV o WebM · hasta 25 MB (15 a 30 segundos)</li><li><b>PDF</b> actas y convenios · hasta 10 MB</li></ul></div>
      <div className="subir-botones"><Link className="button" href="/entregas">Elegir una entrega</Link><Link className="button button-secondary" href="/donaciones">Elegir una donación</Link></div>
    </section>
    {error && <p className="form-error" role="alert">{error} <Link href="/archivos">Restablecer filtros</Link></p>}
    <nav className="catalogo-tabs" aria-label="Filtrar archivos">{filtros.map(([t, c, activo]) => <Link key={t} href={enlace(c)} aria-current={activo ? "page" : undefined}>{t}</Link>)}</nav>
    {r && <>{r.registros.length ? <ul className="galeria">{r.registros.map(a => <li key={a.id} className="galeria-item">
      <a href={`/api/archivos/${a.id}`} target="_blank" rel="noopener" className="galeria-vista">
        {a.tipo === "foto" ? (
          // eslint-disable-next-line @next/next/no-img-element -- la foto sale de GridFS con sesión; next/image no aplica
          <img src={`/api/archivos/${a.id}`} alt={a.descripcion || a.nombre} loading="lazy" />)
          : a.tipo === "video" ? <span className="galeria-video" aria-hidden="true"><i>▶</i>VIDEO</span>
          : <span className="galeria-pdf" aria-hidden="true">PDF</span>}</a>
      <div className="galeria-cuerpo"><strong title={a.nombre}>{a.descripcion || (a.tipo === "foto" ? "Fotografía" : a.tipo === "video" ? "Video de evidencia" : a.dueno.entidad === "convenios" ? "Convenio firmado" : "Documento PDF")}</strong>
        <small>{a.nombre} · {tam(a.bytes)}</small>
        <Link className="record-link" href={`/${a.dueno.entidad}/${a.dueno.id}`}>{ENTIDAD[a.dueno.entidad]} {a.dueno.codigo}</Link>
        <small>{a.dueno.contraparte}{a.fecha ? ` · ${fechaVisible(a.fecha)}` : ""}</small>
        <div className="galeria-acciones"><a href={`/api/archivos/${a.id}`} target="_blank" rel="noopener">Ver</a><a href={`/api/archivos/${a.id}?descargar=1`}>Descargar</a></div></div>
    </li>)}</ul> : <div className="panel-card operation-empty"><h2>{f.tipo === "video" ? "Todavía no hay videos" : "No hay archivos con este filtro"}</h2>
      <p>{f.tipo === "video" ? "Graba un video corto de la carga o de la entrega y súbelo desde su expediente: abre una entrega, entra a «Añadir una evidencia» y elige el video."
        : "Las evidencias se suben desde cada donación o entrega."}</p>
      {f.tipo === "video" && <Link className="button" href="/entregas">Ir a las entregas</Link>}</div>}
      <p className="record-note">{r.total} archivos · {r.conteo.foto || 0} fotos, {r.conteo.video || 0} videos y {r.conteo.pdf || 0} PDF. Se guardan en MongoDB (GridFS) y solo los ven las cuentas con permiso sobre su expediente. Las fotos muestran productos o etiquetas, sin beneficiarios.</p>
      {r.paginas > 1 && <nav className="operation-pagination" aria-label="Páginas"><span>Página {r.pagina} de {r.paginas}</span><div>
        {r.pagina > 1 && <Link href={`${enlace({})}${enlace({}).includes("?") ? "&" : "?"}pagina=${r.pagina - 1}`}>← Anterior</Link>}
        {r.pagina < r.paginas && <Link href={`${enlace({})}${enlace({}).includes("?") ? "&" : "?"}pagina=${r.pagina + 1}`}>Siguiente →</Link>}</div></nav>}</>}
  </AppFrame>;
}
