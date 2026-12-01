import "server-only";
import { obtenerBase } from "./db";
import { alcanceOperaciones } from "./operaciones/modelo";
import type { UsuarioPublico } from "./auth/types";

export interface LoteUrgente { id: string; codigo: string; producto: string; cantidad: number; unidad: string; zona: string; vence: string; dias: number }

/** Lotes con saldo que vencen en los próximos días, y la organización que más recibió en 90 días como sugerencia. */
export async function lotesUrgentes(u: UsuarioPublico, dias = 7) {
  const bd = await obtenerBase(), ahora = new Date(), limite = new Date(ahora.getTime() + dias * 86400000);
  const filtro = { estado: { $nin: ["descartado", "vencido"] }, cantidadEnBodega: { $gt: 0 }, fechaVencimiento: { $gte: ahora, $lte: limite } };
  const [lotes, total, sugeridas] = await Promise.all([
    bd.collection("lotes").find(filtro, { projection: { codigo: 1, producto: 1, cantidadEnBodega: 1, cantidadReservada: 1, unidad: 1, zona: 1, fechaVencimiento: 1 } })
      .sort({ fechaVencimiento: 1, codigo: 1 }).limit(6).toArray(),
    bd.collection("lotes").countDocuments(filtro),
    bd.collection("entregas").aggregate<{ _id: string; entregas: number }>([
      { $match: { ...alcanceOperaciones(u, "entregas"), estado: { $ne: "cancelada" }, fechaEntrega: { $gte: new Date(ahora.getTime() - 90 * 86400000) } } },
      { $group: { _id: "$organizacion.nombre", entregas: { $sum: 1 } } }, { $sort: { entregas: -1, _id: 1 } }, { $limit: 2 }]).toArray()
  ]);
  const urgentes: LoteUrgente[] = lotes.map(l => {
    const disponible = Math.max(0, Number(l.cantidadEnBodega || 0) - Number(l.cantidadReservada || 0)), vence = l.fechaVencimiento as Date;
    return { id: String(l._id), codigo: String(l.codigo || ""), producto: String(l.producto || ""), cantidad: Math.round(disponible * 1000) / 1000,
      unidad: String(l.unidad || ""), zona: String(l.zona || ""), vence: vence.toISOString(), dias: Math.max(0, Math.ceil((vence.getTime() - ahora.getTime()) / 86400000)) };
  }).filter(l => l.cantidad > 0);
  return { urgentes, total, dias, sugerencia: sugeridas.map(s => s._id).filter(Boolean) as string[] };
}
