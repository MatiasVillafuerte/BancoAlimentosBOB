import "server-only";
import type { Document } from "mongodb";
import type { UsuarioPublico } from "./auth/types";
import { obtenerBase } from "./db";
import { alcanceOperaciones, ETIQUETAS } from "./operaciones/modelo";
import { ErrorRegistro } from "./registros/modelo";
import { ETIQUETAS_TRANSPORTE, estadoLote } from "./inventario/modelo";
import { libroXlsx, type Color, type Hoja } from "./xlsx";

export const EXPORTABLES = ["donaciones", "entregas", "inventario"] as const;
export type Exportable = typeof EXPORTABLES[number];
const MAX = 5000;
const ROLES = { administrador: "Administración", coordinador: "Coordinación", voluntario: "Voluntariado" } as const;
const fecha = (d: unknown) => d instanceof Date ? d : null;
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;
const redondear = (n: number) => Math.round(n * 100) / 100;
const hoyTexto = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz" }).format(new Date());
const generado = (u: UsuarioPublico, filtro: string) =>
  `Banco de Alimentos de Bolivia · ${filtro} · Generado el ${new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", dateStyle: "long", timeStyle: "short" }).format(new Date())} por ${u.nombre} (${ROLES[u.rol]})`;
const colorOperacion = (v: unknown): Color | undefined => {
  const e = String(v);
  if (/Completada/.test(e)) return "verde";
  if (/observaciones/.test(e)) return "rojo";
  if (/revisar|documentar/.test(e)) return "ambar";
  return /Cancelada/.test(e) ? "gris" : undefined;
};

/** Agrupa filas [clave, cantidad, kg] sumando por clave y ordena de mayor a menor. */
function agrupar(filas: [string, number, number, number][]) {
  const mapa = new Map<string, [number, number, number]>();
  for (const [k, a, b, c] of filas) { const x = mapa.get(k) || [0, 0, 0]; mapa.set(k, [x[0] + a, x[1] + b, x[2] + c]); }
  return [...mapa].sort((p, q) => q[1][1] - p[1][1] || q[1][0] - p[1][0]);
}

/** Exporta lo que la cuenta puede ver, con el filtro de estado opcional de la lista. */
export async function exportar(u: UsuarioPublico, tipo: Exportable, estado: string) {
  if (estado && !/^[a-z_]{3,30}$/.test(estado)) throw new ErrorRegistro("Estado no válido.");
  const bd = await obtenerBase(), filtroEstado = estado ? { estado } : {};
  const filtroTexto = estado ? `Estado: ${ETIQUETAS[estado] || estado}` : "Todos los estados";
  let hojas: Hoja[], filasTotal: number;
  if (tipo === "donaciones") {
    const filas = await bd.collection("donaciones").find({ ...alcanceOperaciones(u, "donaciones"), ...filtroEstado },
      { projection: { codigo: 1, fechaRecepcion: 1, "donante.nombre": 1, estado: 1, pesoTotalKg: 1 } }).sort({ fechaRecepcion: -1 }).limit(MAX).toArray();
    const lotes = await bd.collection("lotes").aggregate<{ _id: unknown; lotes: number; productos: string[] }>([
      { $match: { donacionId: { $in: filas.map(f => f._id) } } }, { $group: { _id: "$donacionId", lotes: { $sum: 1 }, productos: { $addToSet: "$producto" } } }]).toArray();
    const porDon = new Map(lotes.map(l => [String(l._id), l]));
    const datos = filas.map((d: Document) => ({ codigo: d.codigo, fecha: fecha(d.fechaRecepcion), donante: String(d.donante?.nombre || "Sin nombre"),
      estado: ETIQUETAS[d.estado] || d.estado, lotes: porDon.get(String(d._id))?.lotes ?? 0, productos: (porDon.get(String(d._id))?.productos || []).join(", "), kg: num(d.pesoTotalKg) }));
    const kg = redondear(datos.reduce((n, d) => n + (d.kg ?? 0), 0));
    hojas = [{ nombre: "Donaciones", titulo: "Donaciones recibidas", subtitulo: generado(u, filtroTexto),
      indicadores: [{ etiqueta: "Donaciones", valor: datos.length }, { etiqueta: "Donantes distintos", valor: new Set(datos.map(d => d.donante)).size },
        { etiqueta: "Lotes", valor: datos.reduce((n, d) => n + d.lotes, 0) }, { etiqueta: "Peso total (kg)", valor: kg, decimales: true },
        { etiqueta: "Con observaciones", valor: datos.filter(d => /observaciones/.test(d.estado)).length }],
      columnas: [{ titulo: "Código", ancho: 16, tipo: "centro" }, { titulo: "Fecha de recepción", ancho: 19, tipo: "fechahora" }, { titulo: "Donante", ancho: 34 },
        { titulo: "Estado", ancho: 24, tipo: "centro" }, { titulo: "Lotes", ancho: 9, tipo: "entero" }, { titulo: "Productos", ancho: 46 }, { titulo: "Peso total (kg)", ancho: 16, tipo: "decimal" }],
      filas: datos.map(d => [d.codigo, d.fecha, d.donante, d.estado, d.lotes, d.productos, d.kg]), semaforo: { columna: 3, color: colorOperacion }, totales: [4, 6] },
    { nombre: "Por donante", titulo: "Donaciones por donante", subtitulo: generado(u, filtroTexto),
      columnas: [{ titulo: "Donante", ancho: 40 }, { titulo: "Donaciones", ancho: 14, tipo: "entero" }, { titulo: "Peso total (kg)", ancho: 18, tipo: "decimal" }],
      filas: agrupar(datos.map(d => [d.donante, 1, d.kg ?? 0, 0] as [string, number, number, number])).map(([k, v]) => [k, v[0], redondear(v[1])]), totales: [1, 2] }];
    filasTotal = datos.length;
  } else if (tipo === "entregas") {
    const filas = await bd.collection("entregas").find({ ...alcanceOperaciones(u, "entregas"), ...filtroEstado }, { projection: { codigo: 1, "organizacion.nombre": 1,
      fechaProgramada: 1, fechaEntrega: 1, estado: 1, lugar: 1, recibidoPor: 1, beneficiariosAtendidos: 1, pesoTotalKg: 1, transporte: 1, "firmaRecepcion.firmante": 1 } })
      .sort({ fechaProgramada: -1, fechaEntrega: -1 }).limit(MAX).toArray();
    const datos = filas.map((e: Document) => ({ codigo: e.codigo, org: String(e.organizacion?.nombre || "Sin organización"), estado: ETIQUETAS[e.estado] || e.estado,
      programada: fecha(e.fechaProgramada), entrega: fecha(e.fechaEntrega), lugar: e.lugar, recibido: e.recibidoPor,
      personas: e.fechaEntrega ? num(e.beneficiariosAtendidos) : null, kg: e.fechaEntrega ? num(e.pesoTotalKg) : null,
      transporte: e.transporte?.tipo ? ETIQUETAS_TRANSPORTE[e.transporte.tipo] || e.transporte.tipo : "", placa: e.transporte?.placa, conductor: e.transporte?.conductor, firmo: e.firmaRecepcion?.firmante }));
    const hechas = datos.filter(d => d.entrega);
    hojas = [{ nombre: "Entregas", titulo: "Entregas a organizaciones", subtitulo: generado(u, filtroTexto),
      indicadores: [{ etiqueta: "Entregas", valor: datos.length }, { etiqueta: "Realizadas", valor: hechas.length }, { etiqueta: "Organizaciones", valor: new Set(datos.map(d => d.org)).size },
        { etiqueta: "Personas atendidas", valor: hechas.reduce((n, d) => n + (d.personas ?? 0), 0) }, { etiqueta: "Peso entregado (kg)", valor: redondear(hechas.reduce((n, d) => n + (d.kg ?? 0), 0)), decimales: true }],
      columnas: [{ titulo: "Código", ancho: 16, tipo: "centro" }, { titulo: "Organización", ancho: 32 }, { titulo: "Estado", ancho: 24, tipo: "centro" },
        { titulo: "Fecha programada", ancho: 19, tipo: "fechahora" }, { titulo: "Fecha de entrega", ancho: 19, tipo: "fechahora" }, { titulo: "Lugar", ancho: 28 }, { titulo: "Recibido por", ancho: 24 },
        { titulo: "Personas atendidas", ancho: 12, tipo: "entero" }, { titulo: "Peso (kg)", ancho: 12, tipo: "decimal" }, { titulo: "Transporte", ancho: 14, tipo: "centro" },
        { titulo: "Placa", ancho: 11, tipo: "centro" }, { titulo: "Conductor", ancho: 22 }, { titulo: "Firmó", ancho: 22 }],
      filas: datos.map(d => [d.codigo, d.org, d.estado, d.programada, d.entrega, d.lugar, d.recibido, d.personas, d.kg, d.transporte, d.placa, d.conductor, d.firmo]),
      semaforo: { columna: 2, color: colorOperacion }, totales: [7, 8] },
    { nombre: "Por organización", titulo: "Entregas realizadas por organización", subtitulo: generado(u, filtroTexto),
      columnas: [{ titulo: "Organización", ancho: 38 }, { titulo: "Entregas", ancho: 12, tipo: "entero" }, { titulo: "Personas atendidas", ancho: 18, tipo: "entero" }, { titulo: "Peso (kg)", ancho: 14, tipo: "decimal" }],
      filas: agrupar(hechas.map(d => [d.org, 1, d.personas ?? 0, d.kg ?? 0] as [string, number, number, number])).map(([k, v]) => [k, v[0], v[1], redondear(v[2])]), totales: [1, 2, 3] }];
    filasTotal = datos.length;
  } else {
    const ahora = new Date();
    const filas = await bd.collection("lotes").find(estado ? { estado } : {}, { projection: { codigo: 1, producto: 1, categoria: 1, cantidad: 1, cantidadEnBodega: 1,
      cantidadReservada: 1, unidad: 1, zona: 1, fechaVencimiento: 1, estado: 1, pesoKg: 1 } }).sort({ fechaVencimiento: 1, codigo: 1 }).limit(MAX).toArray();
    const datos = filas.map((l: Document) => {
      const bodega = num(l.cantidadEnBodega) ?? 0, reservada = num(l.cantidadReservada) ?? 0, vence = fecha(l.fechaVencimiento);
      const real = estadoLote({ estado: l.estado, cantidadEnBodega: bodega, fechaVencimiento: vence }, ahora);
      const dias = vence ? Math.ceil((vence.getTime() - ahora.getTime()) / 86400000) : null;
      const situacion = real === "vencido" ? "Vencido" : real === "descartado" ? "Descartado" : real === "agotado" ? "Agotado" : dias !== null && dias <= 7 ? "Vence pronto" : "Vigente";
      return { l, bodega, reservada, vence, dias, situacion, libre: Math.round(Math.max(0, bodega - reservada) * 1000) / 1000 };
    });
    const cuenta = (s: string) => datos.filter(d => d.situacion === s).length;
    const resumen = (campo: "categoria" | "zona") => agrupar(datos.filter(d => d.situacion !== "Descartado").map(d => [String(d.l[campo] || "Sin dato"), 1, num(d.l.pesoKg) ?? 0, d.situacion === "Vencido" || d.situacion === "Vence pronto" ? 1 : 0] as [string, number, number, number]));
    const hojaResumen = (nombre: string, titulo: string, campo: "categoria" | "zona"): Hoja => ({ nombre, titulo, subtitulo: generado(u, filtroTexto),
      columnas: [{ titulo: campo === "zona" ? "Zona" : "Categoría", ancho: 26 }, { titulo: "Lotes", ancho: 10, tipo: "entero" }, { titulo: "Peso (kg)", ancho: 14, tipo: "decimal" }, { titulo: "Vencidos o por vencer", ancho: 22, tipo: "entero" }],
      filas: resumen(campo).map(([k, v]) => [k, v[0], redondear(v[1]), v[2]]), totales: [1, 2, 3] });
    hojas = [{ nombre: "Inventario", titulo: "Inventario de lotes", subtitulo: generado(u, filtroTexto),
      indicadores: [{ etiqueta: "Lotes", valor: datos.length }, { etiqueta: "Vigentes", valor: cuenta("Vigente") }, { etiqueta: "Vencen en 7 días", valor: cuenta("Vence pronto") },
        { etiqueta: "Vencidos", valor: cuenta("Vencido") }, { etiqueta: "Con reservas", valor: datos.filter(d => d.reservada > 0).length }],
      columnas: [{ titulo: "Lote", ancho: 11, tipo: "centro" }, { titulo: "Producto", ancho: 32 }, { titulo: "Categoría", ancho: 16 }, { titulo: "Recibido", ancho: 11, tipo: "cantidad" },
        { titulo: "En bodega", ancho: 11, tipo: "cantidad" }, { titulo: "Reservado", ancho: 11, tipo: "cantidad" }, { titulo: "Disponible", ancho: 12, tipo: "cantidad" }, { titulo: "Unidad", ancho: 10, tipo: "centro" },
        { titulo: "Zona", ancho: 8, tipo: "centro" }, { titulo: "Vence", ancho: 12, tipo: "fecha" }, { titulo: "Días para vencer", ancho: 12, tipo: "entero" }, { titulo: "Situación", ancho: 15, tipo: "centro" }, { titulo: "Peso (kg)", ancho: 11, tipo: "decimal" }],
      filas: datos.map(d => [d.l.codigo, d.l.producto, d.l.categoria, num(d.l.cantidad), d.bodega, d.reservada, d.libre, d.l.unidad, d.l.zona, d.vence, d.dias, d.situacion, num(d.l.pesoKg)]),
      semaforo: { columna: 11, color: v => v === "Vigente" ? "verde" : v === "Vence pronto" ? "ambar" : v === "Vencido" ? "rojo" : "gris" }, totales: [12] },
    hojaResumen("Por categoría", "Inventario por categoría", "categoria"), hojaResumen("Por zona", "Inventario por zona de bodega", "zona")];
    filasTotal = datos.length;
  }
  return { bytes: libroXlsx(hojas), nombre: `bab-${tipo}${estado ? `-${estado}` : ""}-${hoyTexto()}.xlsx`, filas: filasTotal };
}
