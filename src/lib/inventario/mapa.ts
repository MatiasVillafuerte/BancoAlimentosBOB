import "server-only";
import { obtenerBase } from "../db";
import { ZONAS_RECEPCION } from "../registros/modelo";

export type NivelLote = "vencido" | "pronto" | "ok" | "sin_fecha";
export interface LoteMapa { id: string; codigo: string; producto: string; dias: number | null; nivel: NivelLote }
export interface ZonaMapa { zona: string; nombre: string; estantes: { estante: string; lotes: LoteMapa[] }[]; sinEstante: LoteMapa[]; total: number }

/** Lotes con saldo físico ubicados en las cuatro zonas y sus cuatro estantes (Z1-E1 … Z4-E4). */
export async function mapaBodega(): Promise<ZonaMapa[]> {
  const bd = await obtenerBase(), ahora = Date.now();
  const lotes = await bd.collection("lotes").find({ cantidadEnBodega: { $gt: 0 }, estado: { $ne: "descartado" } },
    { projection: { codigo: 1, producto: 1, zona: 1, ubicacion: 1, fechaVencimiento: 1, estado: 1 } }).sort({ fechaVencimiento: 1 }).limit(400).toArray();
  return Object.entries(ZONAS_RECEPCION).map(([zona, nombre]) => {
    const deZona = lotes.filter(l => l.zona === zona || String(l.ubicacion || "").startsWith(`${zona}-`)).map(l => {
      const vence = l.fechaVencimiento instanceof Date ? l.fechaVencimiento.getTime() : null, dias = vence === null ? null : Math.ceil((vence - ahora) / 86400000);
      const nivel: NivelLote = l.estado === "vencido" || (dias !== null && dias < 0) ? "vencido" : dias === null ? "sin_fecha" : dias <= 14 ? "pronto" : "ok";
      return { id: String(l._id), codigo: String(l.codigo || ""), producto: String(l.producto || ""), dias, nivel, ubicacion: String(l.ubicacion || "") };
    });
    const estantes = ["E1", "E2", "E3", "E4"].map(e => ({ estante: e, lotes: deZona.filter(l => l.ubicacion === `${zona}-${e}`) }));
    return { zona, nombre, estantes, sinEstante: deZona.filter(l => !/^Z\d-E[1-4]$/.test(l.ubicacion)), total: deZona.length };
  });
}
