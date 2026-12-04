import Link from "next/link";
import { actividadReciente } from "@/lib/actividad";
import type { UsuarioPublico } from "@/lib/auth/types";
import { fechaVisible } from "@/lib/formato";

export type Etapa = { titulo: string; detalle: string; valor?: number; unidad?: string; enlace: string };
/** El modelo de trabajo del BAB en cinco etapas. La cifra es opcional: se omite cuando las tarjetas del resumen ya la muestran. */
export function EtapasBab({ etapas }: { etapas: Etapa[] }) {
  return <nav className="etapas-bab" aria-label="Etapas del Banco de Alimentos">
    <ol>{etapas.map((e, i) => <li key={e.titulo} style={{ animationDelay: `${0.08 * i}s` }}><Link href={e.enlace}>
      <span className="etapa-n">{String(i + 1).padStart(2, "0")}</span><strong>{e.titulo}</strong><small>{e.detalle}</small>
      {e.valor !== undefined && <span className="etapa-valor"><b>{e.valor.toLocaleString("es-BO")}</b> {e.unidad}</span>}</Link></li>)}</ol>
  </nav>;
}
/** Línea de tiempo de los últimos hechos de los expedientes. */
export async function ActividadReciente({ usuario }: { usuario: UsuarioPublico }) {
  const eventos = await actividadReciente(usuario);
  return <section className="panel-card actividad-reciente" aria-labelledby="actividad-titulo">
    <div className="section-title"><div><h2 id="actividad-titulo">Actividad reciente</h2><p className="section-sub">Últimos cambios en los expedientes, con quién los hizo.</p></div></div>
    {eventos.length ? <ol className="actividad-lista">{eventos.map((e, i) => <li key={`${e.id}-${i}`} className={`tono-punto-${e.tono}`}>
      <Link href={`/${e.tipo}/${e.id}`}><strong>{e.texto} · {e.codigo}</strong>
        <small>{[e.contraparte, fechaVisible(e.fecha, true), e.persona].filter(Boolean).join(" · ")}</small></Link></li>)}</ol>
      : <p className="muted-copy">Todavía no hay actividad en tus expedientes.</p>}
  </section>;
}
