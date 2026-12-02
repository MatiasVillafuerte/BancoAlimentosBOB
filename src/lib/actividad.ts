import "server-only";
import type { Document } from "mongodb";
import type { UsuarioPublico } from "./auth/types";
import { obtenerBase } from "./db";
import { alcanceOperaciones } from "./operaciones/modelo";

const TEXTO: Record<string, string> = {
  recepcion_registrada: "Donación recibida", entrega_programada: "Entrega programada", entrega_confirmada: "Entrega confirmada",
  entrega_cancelada: "Entrega cancelada", programacion_modificada: "Programación modificada", archivo_incorporado: "Evidencia subida",
  archivo_retirado: "Evidencia retirada", enviar: "Enviada a revisión", revision_aprobada: "Expediente aprobado", revision_observada: "Expediente observado",
  expediente_reabierto: "Expediente reabierto", datos_actualizados: "Datos corregidos", reserva_reducida_por_movimiento: "Reserva reducida", cantidad_corregida: "Cantidad corregida"
};
export interface EventoActividad { tipo: "donaciones" | "entregas"; id: string; codigo: string; texto: string; contraparte: string; fecha: string; persona: string; tono: "verde" | "rojo" | "maiz" | "azul" }

/** Últimos hechos del historial de expedientes visibles para la cuenta (más reciente primero). */
export async function actividadReciente(u: UsuarioPublico, limite = 7): Promise<EventoActividad[]> {
  const bd = await obtenerBase();
  const etapa = (tipo: string) => [{ $project: { codigo: 1, contraparte: tipo === "donaciones" ? "$donante.nombre" : "$organizacion.nombre", historial: { $slice: ["$historial", -10] } } },
    { $unwind: "$historial" }, { $project: { tipo: { $literal: tipo }, codigo: 1, contraparte: 1, accion: "$historial.accion", fecha: "$historial.fecha", usuarioId: "$historial.usuarioId" } }];
  const eventos = await bd.collection("donaciones").aggregate<Document>([
    { $match: alcanceOperaciones(u, "donaciones") }, ...etapa("donaciones"),
    { $unionWith: { coll: "entregas", pipeline: [{ $match: alcanceOperaciones(u, "entregas") }, ...etapa("entregas")] } },
    { $match: { fecha: { $type: "date" } } }, { $sort: { fecha: -1 } }, { $limit: limite },
    { $lookup: { from: "voluntarios", localField: "usuarioId", foreignField: "_id", as: "p", pipeline: [{ $project: { nombre: 1 } }] } }
  ]).toArray();
  return eventos.map(e => {
    const a = String(e.accion || "");
    return { tipo: e.tipo, id: String(e._id), codigo: String(e.codigo || ""), texto: TEXTO[a] || a.replace(/_/g, " "), contraparte: String(e.contraparte || ""),
      fecha: (e.fecha as Date).toISOString(), persona: String(e.p?.[0]?.nombre || ""),
      tono: /aprobada|confirmada|registrada/.test(a) ? "verde" : /observada|cancelada|retirado/.test(a) ? "rojo" : /archivo|enviar/.test(a) ? "azul" : "maiz" };
  });
}
