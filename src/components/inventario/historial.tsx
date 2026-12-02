import Link from "next/link";
import { ETIQUETAS_MOVIMIENTO, SIGNOS_MOVIMIENTO } from "@/lib/inventario/modelo";
import { cantidadVisible, fechaVisible } from "@/components/operaciones/presentacion";

export interface MovimientoVista {
  id: string; tipo: string; fecha: string; cantidad: number; unidad: string; motivo: string;
  ajusteNeto: number; cantidadEfectiva: number; devuelto: number;
  responsable?: { nombre: string } | null; origenId?: string | null; entregaId?: string | null;
}

// Línea de tiempo: cada movimiento tiene su color y su signo. Verde entra, rojo sale, gris corrige.
function clase(tipo: string) {
  if (tipo.startsWith("ajuste")) return "mov-ajuste";
  return SIGNOS_MOVIMIENTO[tipo] > 0 ? "mov-entrada" : "mov-salida";
}
const simbolo = (tipo: string) => tipo === "recepcion" ? "↓" : tipo === "entrega" ? "→" : tipo === "merma" ? "✕" : tipo.startsWith("ajuste") ? "≈" : SIGNOS_MOVIMIENTO[tipo] > 0 ? "↩" : "↪";

export function HistorialMovimientos({ movimientos }: { movimientos: MovimientoVista[] }) {
  if (!movimientos.length) return <p className="muted-copy">Este lote todavía no tiene movimientos.</p>;
  return <ol className="historial-mov" aria-label="Movimientos del lote">
    {movimientos.map((m, i) => <li key={m.id} className={clase(m.tipo)} style={{ animationDelay: `${i * 70}ms` }}>
      <span className="mov-punto" aria-hidden="true">{simbolo(m.tipo)}</span>
      <div className="mov-tarjeta">
        <div className="mov-cabecera">
          <strong>{ETIQUETAS_MOVIMIENTO[m.tipo]}</strong>
          <span className="mov-cantidad">{SIGNOS_MOVIMIENTO[m.tipo] > 0 ? "+" : "−"}{cantidadVisible(m.cantidad, m.unidad)}</span>
        </div>
        <p className="mov-motivo">{m.motivo}</p>
        <p className="mov-meta">{fechaVisible(m.fecha, true)} · {m.responsable?.nombre || "Responsable no disponible"} · Ref. {m.id.slice(-8)}</p>
        {(m.ajusteNeto !== 0 || m.devuelto > 0) && <p className="mov-correccion">
          {m.ajusteNeto !== 0 && <>Corregida a {cantidadVisible(m.cantidadEfectiva, m.unidad)} ({m.ajusteNeto > 0 ? "+" : ""}{cantidadVisible(m.ajusteNeto, m.unidad)}). </>}
          {m.devuelto > 0 && <>Devuelto: {cantidadVisible(m.devuelto, m.unidad)}.</>}</p>}
        {(m.origenId || m.entregaId) && <p className="mov-enlaces">
          {m.origenId && <small>Corrige el movimiento {m.origenId.slice(-8)}</small>}
          {m.entregaId && <Link className="record-link" href={`/entregas/${m.entregaId}`}>Ver entrega →</Link>}</p>}
      </div>
    </li>)}
  </ol>;
}
