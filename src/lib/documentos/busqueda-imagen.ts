import "server-only";
import { ObjectId, type Document } from "mongodb";
import type { UsuarioPublico } from "../auth/types";
import { obtenerBase } from "../db";
import { alcanceOperaciones, type TipoOperacion } from "../operaciones/modelo";
import { ErrorRegistro } from "../registros/modelo";
import { validarContenido } from "./validacion";
import { huellaVisual } from "./huella-visual";
import { distanciaHuellas, similitud } from "./huella-distancia";

const MAX_DISTANCIA = 20, MAX_RESULTADOS = 12;
export interface CoincidenciaImagen {
  archivoId: string; entidad: TipoOperacion; operacionId: string; codigo: string; contraparte: string; estado: string;
  fecha: string | null; producto: string | null; descripcion: string; similitud: number; nivel: "igual" | "muy parecida" | "parecida";
}

/** Busca fotografías de expedientes visibles para la cuenta que se parezcan a la imagen recibida. */
export async function buscarPorImagen(usuario: UsuarioPublico, bytes: Buffer) {
  const contenido = await validarContenido(bytes, "consulta");
  if (contenido.tipo !== "foto") throw new ErrorRegistro("Sube una fotografía JPEG, PNG o WebP para buscar.", 415);
  const objetivo = await huellaVisual(bytes), bd = await obtenerBase();
  const archivos = await bd.collection("fs.files").find({ "metadata.huellaVisual": { $type: "string" },
    "metadata.entidad": { $in: ["donaciones", "entregas"] }, "metadata.estado": { $in: ["vinculado", null] } },
  { projection: { _id: 1, "metadata.huellaVisual": 1, "metadata.entidad": 1, "metadata.entidadId": 1, "metadata.loteId": 1, "metadata.descripcion": 1 } })
    .limit(5000).toArray();
  const cercanos = archivos.map(f => ({ f, d: distanciaHuellas(objetivo, f.metadata.huellaVisual) }))
    .filter(x => x.d <= MAX_DISTANCIA && x.f.metadata.entidadId instanceof ObjectId).sort((a, b) => a.d - b.d);
  const operaciones = new Map<string, Document>();
  for (const entidad of ["donaciones", "entregas"] as const) {
    const ids = cercanos.filter(x => x.f.metadata.entidad === entidad).map(x => x.f.metadata.entidadId);
    if (!ids.length) continue;
    const visibles = await bd.collection(entidad).find({ _id: { $in: ids }, ...alcanceOperaciones(usuario, entidad) }, { projection: {
      codigo: 1, estado: 1, archivos: 1, "donante.nombre": 1, "organizacion.nombre": 1, fechaRecepcion: 1, fechaEntrega: 1, fechaProgramada: 1 } }).toArray();
    for (const o of visibles) operaciones.set(`${entidad}:${o._id}`, o);
  }
  const lotesIds = cercanos.map(x => x.f.metadata.loteId).filter((i): i is ObjectId => i instanceof ObjectId);
  const lotes = new Map((lotesIds.length ? await bd.collection("lotes").find({ _id: { $in: lotesIds } }, { projection: { producto: 1 } }).toArray() : [])
    .map(l => [String(l._id), String(l.producto || "")]));
  const resultados: CoincidenciaImagen[] = [];
  for (const { f, d } of cercanos) {
    const entidad = f.metadata.entidad as TipoOperacion, o = operaciones.get(`${entidad}:${f.metadata.entidadId}`);
    // Solo fotos activas del expediente: una retirada no aparece en la búsqueda.
    if (!o || !(o.archivos || []).some((a: unknown) => a instanceof ObjectId && a.equals(f._id))) continue;
    const fecha = entidad === "donaciones" ? o.fechaRecepcion : o.fechaEntrega ?? o.fechaProgramada;
    resultados.push({ archivoId: String(f._id), entidad, operacionId: String(o._id), codigo: String(o.codigo || ""),
      contraparte: String((entidad === "donaciones" ? o.donante?.nombre : o.organizacion?.nombre) || "Sin registro"), estado: String(o.estado || ""),
      fecha: fecha instanceof Date ? fecha.toISOString() : null, producto: f.metadata.loteId ? lotes.get(String(f.metadata.loteId)) || null : null,
      descripcion: String(f.metadata.descripcion || ""), similitud: similitud(d), nivel: d <= 4 ? "igual" : d <= 12 ? "muy parecida" : "parecida" });
    if (resultados.length >= MAX_RESULTADOS) break;
  }
  const sinHuella = await bd.collection("fs.files").countDocuments({ "metadata.tipo": "foto", "metadata.huellaVisual": { $exists: false } });
  return { resultados, revisadas: archivos.length, sinHuella };
}
