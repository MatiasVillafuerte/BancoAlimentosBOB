import type { TipoOperacion } from "@/lib/operaciones/modelo";
import { Icono } from "@/components/iconos";

// Muestra en qué paso del recorrido documental está una operación.
const pasosDonacion = [
  { estado: "por_documentar", titulo: "Recibida en bodega", detalle: "Lotes en inventario" },
  { estado: "recibida", titulo: "Enviada a revisión", detalle: "Datos y fotos completos" },
  { estado: "completada", titulo: "Completada", detalle: "Aprobada por administración" }
];
const pasosEntrega = [
  { estado: "programada", titulo: "Programada", detalle: "Productos reservados" },
  { estado: "por_documentar", titulo: "Entregada", detalle: "Salida física registrada" },
  { estado: "entregada", titulo: "Enviada a revisión", detalle: "Datos y fotos completos" },
  { estado: "completada", titulo: "Completada", detalle: "Aprobada por administración" }
];

export function ProgresoExpediente({ tipo, estado }: { tipo: TipoOperacion; estado: string }) {
  const pasos = tipo === "donaciones" ? pasosDonacion : pasosEntrega;
  if (estado === "cancelada") return <p className="progreso-aviso">Entrega cancelada antes de salir de bodega: sus reservas se liberaron.</p>;
  // Una operación observada vuelve al paso de documentación hasta que se corrija.
  const actual = estado === "observada" ? pasos.findIndex(p => p.estado === "por_documentar") : pasos.findIndex(p => p.estado === estado);
  return <ol className="progreso" aria-label="Avance del expediente">
    {pasos.map((p, i) => {
      const clase = i < actual || estado === "completada" ? "hecho" : i === actual ? (estado === "observada" ? "observado" : "actual") : "pendiente";
      const texto = clase === "hecho" ? "completado" : clase === "pendiente" ? "pendiente" : clase === "observado" ? "requiere corrección" : "paso actual";
      return <li key={p.estado} className={clase} aria-current={i === actual ? "step" : undefined}>
        <span className="progreso-punto" aria-hidden="true">{clase === "hecho" ? <Icono nombre="check" tamano={16} /> : i + 1}</span>
        <div><strong>{p.titulo}</strong><small>{estado === "observada" && i === actual ? "Corrección solicitada" : p.detalle}</small>
          <span className="sr-only"> ({texto})</span></div>
      </li>;
    })}
  </ol>;
}
