import "server-only";
import { obtenerBase } from "../db";
import { ZONAS_RECEPCION } from "../registros/modelo";

export type NivelLote = "vencido" | "pronto" | "ok" | "sin_fecha";
export interface LoteMapa { id: string; codigo: string; producto: string; dias: number | null; nivel: NivelLote;
  categoria: string; enBodega: number; reservada: number; unidad: string; vence: string | null; ubicacion: string }
export interface MuelleBodega { pendientes: { id: string; codigo: string; organizacion: string; fecha: string; atrasada: boolean }[]; hoy: number; atrasadas: number }
export interface ZonaMapa { zona: string; nombre: string; estantes: { estante: string; lotes: LoteMapa[] }[]; sinEstante: LoteMapa[]; total: number }

/** Lotes con saldo físico ubicados en las cuatro zonas y sus cuatro estantes (Z1-E1 … Z4-E4). */
export async function mapaBodega(): Promise<ZonaMapa[]> {
  const bd = await obtenerBase(), ahora = Date.now();
  const lotes = await bd.collection("lotes").find({ cantidadEnBodega: { $gt: 0 }, estado: { $ne: "descartado" } },
    { projection: { codigo: 1, producto: 1, zona: 1, ubicacion: 1, fechaVencimiento: 1, estado: 1, categoria: 1, cantidadEnBodega: 1, cantidadReservada: 1, unidad: 1 } }).sort({ fechaVencimiento: 1 }).limit(400).toArray();
  return Object.entries(ZONAS_RECEPCION).map(([zona, nombre]) => {
    const deZona = lotes.filter(l => l.zona === zona || String(l.ubicacion || "").startsWith(`${zona}-`)).map(l => {
      const vence = l.fechaVencimiento instanceof Date ? l.fechaVencimiento.getTime() : null, dias = vence === null ? null : Math.ceil((vence - ahora) / 86400000);
      const nivel: NivelLote = l.estado === "vencido" || (dias !== null && dias < 0) ? "vencido" : dias === null ? "sin_fecha" : dias <= 14 ? "pronto" : "ok";
      return { id: String(l._id), codigo: String(l.codigo || ""), producto: String(l.producto || ""), dias, nivel, ubicacion: String(l.ubicacion || ""),
        categoria: String(l.categoria || "otro"), enBodega: Number(l.cantidadEnBodega) || 0, reservada: Number(l.cantidadReservada) || 0, unidad: String(l.unidad || ""),
        vence: l.fechaVencimiento instanceof Date ? l.fechaVencimiento.toISOString() : null };
    });
    const estantes = ["E1", "E2", "E3", "E4"].map(e => ({ estante: e, lotes: deZona.filter(l => l.ubicacion === `${zona}-${e}`) }));
    return { zona, nombre, estantes, sinEstante: deZona.filter(l => !/^Z\d-E[1-4]$/.test(l.ubicacion)), total: deZona.length };
  });
}

/** Entregas programadas que ya deberían salir: las de hoy (hora de Bolivia) y las atrasadas. Son los camiones del muelle. */
export async function muelleBodega(alcance: Record<string, unknown>): Promise<MuelleBodega> {
  const bd = await obtenerBase(), ahora = Date.now();
  const finHoy = new Date(new Date(ahora - 4 * 3600000).toISOString().slice(0, 10) + "T23:59:59.999-04:00");
  const inicioHoy = new Date(finHoy.getTime() - 86400000 + 1);
  const filas = await bd.collection("entregas").find({ ...alcance, estado: "programada", fechaProgramada: { $lte: finHoy } },
    { projection: { codigo: 1, fechaProgramada: 1, "organizacion.nombre": 1 } }).sort({ fechaProgramada: 1 }).limit(20).toArray();
  const pendientes = filas.map(e => ({ id: String(e._id), codigo: String(e.codigo || ""), organizacion: String(e.organizacion?.nombre || ""),
    fecha: e.fechaProgramada instanceof Date ? e.fechaProgramada.toISOString() : "", atrasada: e.fechaProgramada instanceof Date && e.fechaProgramada < inicioHoy }));
  return { pendientes, hoy: pendientes.filter(p => !p.atrasada).length, atrasadas: pendientes.filter(p => p.atrasada).length };
}
