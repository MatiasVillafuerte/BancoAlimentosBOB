import "server-only";
import type { Document } from "mongodb";
import type { UsuarioPublico } from "./auth/types";
import { obtenerBase } from "./db";
import { alcanceOperaciones, ETIQUETAS } from "./operaciones/modelo";
import { ErrorRegistro } from "./registros/modelo";
import { ETIQUETAS_TRANSPORTE } from "./inventario/modelo";
import { libroXlsx, type Hoja } from "./xlsx";

export const EXPORTABLES = ["donaciones", "entregas", "inventario"] as const;
export type Exportable = typeof EXPORTABLES[number];
const MAX = 5000;
const dia = (d: unknown) => d instanceof Date ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" }).format(d) : "";
const fechaSola = (d: unknown) => d instanceof Date ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz", dateStyle: "short" }).format(d) : "";
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;

/** Exporta lo que la cuenta puede ver, con el filtro de estado opcional de la lista. */
export async function exportar(u: UsuarioPublico, tipo: Exportable, estado: string) {
  if (estado && !/^[a-z_]{3,30}$/.test(estado)) throw new ErrorRegistro("Estado no válido.");
  const bd = await obtenerBase(), filtroEstado = estado ? { estado } : {};
  let hoja: Hoja;
  if (tipo === "donaciones") {
    const filas = await bd.collection("donaciones").find({ ...alcanceOperaciones(u, "donaciones"), ...filtroEstado },
      { projection: { codigo: 1, fechaRecepcion: 1, "donante.nombre": 1, estado: 1, pesoTotalKg: 1, items: 1 } }).sort({ fechaRecepcion: -1 }).limit(MAX).toArray();
    const lotes = await bd.collection("lotes").aggregate<{ _id: unknown; lotes: number; productos: string[] }>([
      { $match: { donacionId: { $in: filas.map(f => f._id) } } }, { $group: { _id: "$donacionId", lotes: { $sum: 1 }, productos: { $addToSet: "$producto" } } }]).toArray();
    const porDon = new Map(lotes.map(l => [String(l._id), l]));
    hoja = { nombre: "Donaciones", columnas: [{ titulo: "Código", ancho: 16 }, { titulo: "Fecha de recepción", ancho: 18 }, { titulo: "Donante", ancho: 32 },
      { titulo: "Estado", ancho: 22 }, { titulo: "Lotes", ancho: 8 }, { titulo: "Productos", ancho: 44 }, { titulo: "Peso total (kg)", ancho: 14 }],
    filas: filas.map((d: Document) => { const l = porDon.get(String(d._id)); return [d.codigo, dia(d.fechaRecepcion), d.donante?.nombre, ETIQUETAS[d.estado] || d.estado,
      l?.lotes ?? 0, (l?.productos || []).join(", "), num(d.pesoTotalKg)]; }) };
  } else if (tipo === "entregas") {
    const filas = await bd.collection("entregas").find({ ...alcanceOperaciones(u, "entregas"), ...filtroEstado }, { projection: { codigo: 1, "organizacion.nombre": 1,
      fechaProgramada: 1, fechaEntrega: 1, estado: 1, lugar: 1, recibidoPor: 1, beneficiariosAtendidos: 1, pesoTotalKg: 1, transporte: 1, "firmaRecepcion.firmante": 1 } })
      .sort({ fechaProgramada: -1, fechaEntrega: -1 }).limit(MAX).toArray();
    hoja = { nombre: "Entregas", columnas: [{ titulo: "Código", ancho: 16 }, { titulo: "Organización", ancho: 30 }, { titulo: "Estado", ancho: 22 },
      { titulo: "Fecha programada", ancho: 18 }, { titulo: "Fecha de entrega", ancho: 18 }, { titulo: "Lugar", ancho: 28 }, { titulo: "Recibido por", ancho: 24 },
      { titulo: "Atenciones", ancho: 11 }, { titulo: "Peso (kg)", ancho: 10 }, { titulo: "Transporte", ancho: 14 }, { titulo: "Placa", ancho: 11 },
      { titulo: "Conductor", ancho: 22 }, { titulo: "Firmó", ancho: 22 }],
    filas: filas.map((e: Document) => [e.codigo, e.organizacion?.nombre, ETIQUETAS[e.estado] || e.estado, dia(e.fechaProgramada), dia(e.fechaEntrega), e.lugar,
      e.recibidoPor, e.fechaEntrega ? num(e.beneficiariosAtendidos) : null, e.fechaEntrega ? num(e.pesoTotalKg) : null,
      e.transporte?.tipo ? ETIQUETAS_TRANSPORTE[e.transporte.tipo] || e.transporte.tipo : "", e.transporte?.placa, e.transporte?.conductor, e.firmaRecepcion?.firmante]) };
  } else {
    const filas = await bd.collection("lotes").find(estado ? { estado } : {}, { projection: { codigo: 1, producto: 1, categoria: 1, cantidad: 1, cantidadEnBodega: 1,
      cantidadReservada: 1, unidad: 1, zona: 1, fechaVencimiento: 1, estado: 1, pesoKg: 1 } }).sort({ fechaVencimiento: 1, codigo: 1 }).limit(MAX).toArray();
    hoja = { nombre: "Inventario", columnas: [{ titulo: "Lote", ancho: 10 }, { titulo: "Producto", ancho: 30 }, { titulo: "Categoría", ancho: 16 },
      { titulo: "Recibido", ancho: 10 }, { titulo: "En bodega", ancho: 10 }, { titulo: "Reservado", ancho: 10 }, { titulo: "Disponible", ancho: 11 },
      { titulo: "Unidad", ancho: 10 }, { titulo: "Zona", ancho: 7 }, { titulo: "Vence", ancho: 12 }, { titulo: "Estado", ancho: 14 }, { titulo: "Peso (kg)", ancho: 10 }],
    filas: filas.map((l: Document) => [l.codigo, l.producto, l.categoria, num(l.cantidad), num(l.cantidadEnBodega), num(l.cantidadReservada),
      Math.round(Math.max(0, (num(l.cantidadEnBodega) ?? 0) - (num(l.cantidadReservada) ?? 0)) * 1000) / 1000, l.unidad, l.zona, fechaSola(l.fechaVencimiento), l.estado, num(l.pesoKg)]) };
  }
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz" }).format(new Date());
  return { bytes: libroXlsx([hoja]), nombre: `bab-${tipo}${estado ? `-${estado}` : ""}-${hoy}.xlsx`, filas: hoja.filas.length };
}
