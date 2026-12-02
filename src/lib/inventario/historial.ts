import "server-only";
import { ObjectId, type Document } from "mongodb";
import { obtenerBase } from "../db";
import { ErrorRegistro } from "../registros/modelo";
import { ETIQUETAS_MOVIMIENTO, SIGNOS_MOVIMIENTO, TIPOS_MOVIMIENTO } from "./modelo";

const TAMANO = 25;
export interface FiltrosHistorial { lote: string; tipo: string; mes: string; pagina: number }

export function leerFiltrosHistorial(p: URLSearchParams): FiltrosHistorial {
  for (const k of p.keys()) if (!["lote", "tipo", "mes", "pagina"].includes(k) || p.getAll(k).length !== 1) throw new ErrorRegistro("Filtros no válidos.");
  const lote = (p.get("lote") || "").trim().toUpperCase(), tipo = p.get("tipo") || "", mes = p.get("mes") || "", pagina = Number(p.get("pagina") || "1");
  if (lote && !/^[A-Z0-9-]{1,40}$/.test(lote)) throw new ErrorRegistro("Escribe un código de lote como L-0012.");
  if (tipo && !(TIPOS_MOVIMIENTO as readonly string[]).includes(tipo)) throw new ErrorRegistro("Tipo de movimiento no válido.");
  if (mes && !/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) throw new ErrorRegistro("Mes no válido.");
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 1000) throw new ErrorRegistro("Página no válida.");
  return { lote, tipo, mes, pagina };
}

/** Historial completo de movimientos: solo lectura, nunca se edita ni se borra. */
export async function historialMovimientos(f: FiltrosHistorial) {
  const bd = await obtenerBase(), filtro: Document = {};
  if (f.tipo) filtro.tipo = f.tipo;
  if (f.mes) { const [a, m] = f.mes.split("-").map(Number); filtro.fecha = { $gte: new Date(Date.UTC(a, m - 1, 1, 4)), $lt: new Date(Date.UTC(a, m, 1, 4)) }; }
  if (f.lote) {
    const lotes = await bd.collection("lotes").find({ codigo: { $regex: `^${f.lote.replace(/[-]/g, "\\-")}` } }, { projection: { _id: 1 } }).limit(50).toArray();
    filtro.loteId = { $in: lotes.map(l => l._id) };
  }
  const [movs, total] = await Promise.all([
    bd.collection("movimientos").find(filtro, { projection: { tipo: 1, cantidad: 1, unidad: 1, fecha: 1, motivo: 1, responsableId: 1, loteId: 1, entregaId: 1, origenId: 1 } })
      .sort({ fecha: -1, _id: -1 }).skip((f.pagina - 1) * TAMANO).limit(TAMANO).toArray(),
    bd.collection("movimientos").countDocuments(filtro)
  ]);
  const ids = (c: string) => [...new Set(movs.map(m => m[c]).filter((x): x is ObjectId => x instanceof ObjectId).map(String))].map(i => new ObjectId(i));
  const [lotes, personas, entregas] = await Promise.all([
    bd.collection("lotes").find({ _id: { $in: ids("loteId") } }, { projection: { codigo: 1, producto: 1 } }).toArray(),
    bd.collection("voluntarios").find({ _id: { $in: ids("responsableId") } }, { projection: { nombre: 1 } }).toArray(),
    bd.collection("entregas").find({ _id: { $in: ids("entregaId") } }, { projection: { codigo: 1 } }).toArray()
  ]);
  const mapa = (xs: Document[]) => new Map(xs.map(x => [String(x._id), x]));
  const L = mapa(lotes), P = mapa(personas), E = mapa(entregas);
  return { total, pagina: f.pagina, paginas: Math.ceil(total / TAMANO), registros: movs.map(m => ({
    id: String(m._id), tipo: String(m.tipo), etiqueta: ETIQUETAS_MOVIMIENTO[m.tipo] || m.tipo, signo: SIGNOS_MOVIMIENTO[m.tipo] ?? 0,
    cantidad: Number(m.cantidad || 0), unidad: String(m.unidad || ""), fecha: m.fecha instanceof Date ? m.fecha.toISOString() : null,
    loteId: m.loteId ? String(m.loteId) : null, lote: L.get(String(m.loteId))?.codigo || "—", producto: L.get(String(m.loteId))?.producto || "",
    responsable: P.get(String(m.responsableId))?.nombre || "Sin registro", motivo: String(m.motivo || ""),
    entrega: m.entregaId ? { id: String(m.entregaId), codigo: E.get(String(m.entregaId))?.codigo || "" } : null, corrige: Boolean(m.origenId) })) };
}
