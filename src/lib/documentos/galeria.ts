import "server-only";
import type { Document, ObjectId } from "mongodb";
import type { UsuarioPublico } from "../auth/types";
import { obtenerBase } from "../db";
import { alcanceOperaciones } from "../operaciones/modelo";
import { ErrorRegistro } from "../registros/modelo";

const TAMANO = 24;
export interface FiltrosGaleria { tipo: "" | "foto" | "pdf" | "video"; entidad: "" | "donaciones" | "entregas" | "convenios"; pagina: number }
export function leerFiltrosGaleria(p: URLSearchParams): FiltrosGaleria {
  for (const k of p.keys()) if (!["tipo", "entidad", "pagina"].includes(k) || p.getAll(k).length !== 1) throw new ErrorRegistro("Filtros no válidos.");
  const tipo = p.get("tipo") || "", entidad = p.get("entidad") || "", pagina = Number(p.get("pagina") || "1");
  if (!["", "foto", "pdf", "video"].includes(tipo) || !["", "donaciones", "entregas", "convenios"].includes(entidad)) throw new ErrorRegistro("Filtros no válidos.");
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 500) throw new ErrorRegistro("Página no válida.");
  return { tipo: tipo as FiltrosGaleria["tipo"], entidad: entidad as FiltrosGaleria["entidad"], pagina };
}

/** Todas las evidencias activas que la cuenta puede ver, con su expediente. */
export async function galeria(u: UsuarioPublico, f: FiltrosGaleria) {
  const bd = await obtenerBase();
  const [dons, ents] = await Promise.all([
    bd.collection("donaciones").find(alcanceOperaciones(u, "donaciones"), { projection: { codigo: 1, "donante.nombre": 1, archivos: 1 } }).toArray(),
    bd.collection("entregas").find(alcanceOperaciones(u, "entregas"), { projection: { codigo: 1, "organizacion.nombre": 1, archivos: 1 } }).toArray()
  ]);
  const convs = await bd.collection("convenios").find({ pdfId: { $type: "objectId" } }, { projection: { codigo: 1, version: 1, nombre: 1, pdfId: 1 } }).toArray();
  const duenos = new Map<string, { entidad: string; id: string; codigo: string; contraparte: string }>(), ids: ObjectId[] = [];
  const registrar = (lista: Document[], entidad: string, nombre: (d: Document) => string) => { for (const d of lista)
    for (const a of (entidad === "convenios" ? [d.pdfId] : d.archivos || []) as ObjectId[]) {
      if (!duenos.has(String(a))) ids.push(a);
      duenos.set(String(a), { entidad, id: String(d._id), codigo: String(d.codigo || ""), contraparte: nombre(d) });
    } };
  if (f.entidad !== "entregas" && f.entidad !== "convenios") registrar(dons, "donaciones", d => d.donante?.nombre || "");
  if (f.entidad !== "donaciones" && f.entidad !== "convenios") registrar(ents, "entregas", d => d.organizacion?.nombre || "");
  if (!f.entidad || f.entidad === "convenios") registrar(convs, "convenios", d => `${d.nombre || ""} · versión ${d.version ?? ""}`);
  const filtro: Document = { _id: { $in: ids }, ...(f.tipo ? { "metadata.tipo": f.tipo } : {}) };
  const [archivos, total, porTipo] = await Promise.all([
    bd.collection("fs.files").find(filtro, { projection: { filename: 1, length: 1, uploadDate: 1, "metadata.tipo": 1, "metadata.mimeType": 1, "metadata.descripcion": 1 } })
      .sort({ uploadDate: -1 }).skip((f.pagina - 1) * TAMANO).limit(TAMANO).toArray(),
    bd.collection("fs.files").countDocuments(filtro),
    bd.collection("fs.files").aggregate<{ _id: string; n: number }>([{ $match: { _id: { $in: ids } } }, { $group: { _id: "$metadata.tipo", n: { $sum: 1 } } }]).toArray()
  ]);
  return { total, pagina: f.pagina, paginas: Math.ceil(total / TAMANO), conteo: Object.fromEntries(porTipo.map(t => [t._id, t.n])) as Record<string, number>,
    registros: archivos.map(a => ({ id: String(a._id), nombre: String(a.filename || "archivo"), bytes: Number(a.length || 0),
      fecha: a.uploadDate instanceof Date ? a.uploadDate.toISOString() : null, tipo: a.metadata?.tipo === "foto" ? "foto" : a.metadata?.tipo === "video" ? "video" : "pdf",
      descripcion: String(a.metadata?.descripcion || ""), dueno: duenos.get(String(a._id))! })) };
}
