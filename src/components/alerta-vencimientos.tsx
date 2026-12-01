import Link from "next/link";
import { lotesUrgentes } from "@/lib/alertas-vencimiento";
import { puedeGestionar } from "@/lib/registros/modelo";
import type { UsuarioPublico } from "@/lib/auth/types";

const cuando = (d: number) => d === 0 ? "vence hoy" : d === 1 ? "vence mañana" : `vence en ${d} días`;

/** Aviso de lotes que vencen pronto, con la acción para no perderlos. No se muestra si no hay ninguno. */
export async function AlertaVencimientos({ usuario }: { usuario: UsuarioPublico }) {
  const { urgentes, total, dias, sugerencia } = await lotesUrgentes(usuario);
  if (!urgentes.length) return null;
  return <section className="alerta-vence" aria-labelledby="alerta-vence-titulo">
    <div className="alerta-vence-cabecera">
      <span className="alerta-vence-icono" aria-hidden="true">!</span>
      <div><h2 id="alerta-vence-titulo">{total} {total === 1 ? "lote vence" : "lotes vencen"} en los próximos {dias} días</h2>
        <p>Repártelos antes de que se pierdan. Se ordenan por fecha de vencimiento (FEFO).
          {sugerencia.length > 0 && <> Sugerencia: {sugerencia.join(" o ")}, {sugerencia.length === 1 ? "la organización que más recibió" : "las organizaciones que más recibieron"} en los últimos 90 días.</>}</p></div>
      {puedeGestionar(usuario.rol) && <Link className="button" href="/entregas/nueva">Programar entrega</Link>}
    </div>
    <ul>{urgentes.map(l => <li key={l.id} className={l.dias <= 2 ? "critico" : ""}>
      <Link href={`/inventario/${l.id}`}><strong>{l.producto}</strong><span>{l.codigo} · Zona {l.zona}</span>
        <span className="alerta-vence-cantidad">{l.cantidad} {l.unidad} libres</span><em>{cuando(l.dias)}</em></Link></li>)}</ul>
  </section>;
}
