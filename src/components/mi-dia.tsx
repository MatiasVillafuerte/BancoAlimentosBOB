import Link from "next/link";
import { trabajoDelDia } from "@/lib/mi-dia";
import type { UsuarioPublico } from "@/lib/auth/types";
import { fechaVisible } from "@/lib/formato";

/** Primer bloque del resumen: el trabajo propio de cada rol. */
export async function MiDia({ usuario }: { usuario: UsuarioPublico }) {
  const t = await trabajoDelDia(usuario);
  return <section className={`mi-dia mi-dia-${usuario.rol}`} aria-labelledby="mi-dia-titulo">
    <div className="mi-dia-cabecera"><h2 id="mi-dia-titulo">{t.titulo}</h2><p>{t.descripcion}</p></div>
    <div className="mi-dia-cifras">{t.cifras.map(c => <Link key={c.etiqueta} href={c.enlace} className={`mi-dia-cifra tono-${c.tono}`}>
      <strong>{c.valor}</strong><span>{c.etiqueta}</span></Link>)}</div>
    {t.tareas.length ? <ol className="mi-dia-tareas">{t.tareas.map(x => <li key={`${x.tipo}-${x.id}`} className={x.urgente ? "urgente" : ""}>
      <Link href={`/${x.tipo}/${x.id}`}>
        <span className="mi-dia-codigo">{x.codigo}</span>
        <span className="mi-dia-texto"><strong>{x.titulo}</strong><small>{[x.detalle, x.fecha ? fechaVisible(x.fecha) : ""].filter(Boolean).join(" · ")}</small></span>
        <span className="mi-dia-accion">{x.accion}</span>
      </Link></li>)}</ol> : <p className="mi-dia-vacio">{t.vacio}</p>}
  </section>;
}
