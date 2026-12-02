import "server-only";
import { ObjectId, type Document } from "mongodb";
import type { UsuarioPublico } from "./auth/types";
import { obtenerBase } from "./db";

export interface Tarea { id: string; tipo: "donaciones" | "entregas"; codigo: string; titulo: string; detalle: string; fecha: string | null; urgente: boolean; accion: string }
export interface Cifra { etiqueta: string; valor: number; enlace: string; tono: "rojo" | "azul" | "verde" | "maiz" }
export interface TrabajoDelDia { titulo: string; descripcion: string; tareas: Tarea[]; cifras: Cifra[]; vacio: string }

const iso = (d: unknown) => d instanceof Date ? d.toISOString() : null;
const nombre = (d: Document, tipo: "donaciones" | "entregas") => String((tipo === "donaciones" ? d.donante?.nombre : d.organizacion?.nombre) || "Sin registro");

/** Lo que cada rol tiene que hacer hoy: cada cuenta ve su propio trabajo, no el mismo tablero. */
export async function trabajoDelDia(u: UsuarioPublico): Promise<TrabajoDelDia> {
  const bd = await obtenerBase(), yo = new ObjectId(u.id), ahora = new Date(), en7 = new Date(ahora.getTime() + 7 * 86400000);
  const ent = bd.collection("entregas"), don = bd.collection("donaciones");
  const proy = { codigo: 1, estado: 1, fechaProgramada: 1, fechaEntrega: 1, fechaRecepcion: 1, lugar: 1, "organizacion.nombre": 1, "donante.nombre": 1, requiereReasignacion: 1 };

  if (u.rol === "voluntario") {
    const [asignadas, mias, misDon] = await Promise.all([
      ent.find({ estado: "programada", responsablePrevistoId: yo }, { projection: proy }).sort({ fechaProgramada: 1 }).limit(6).toArray(),
      ent.find({ estado: { $in: ["por_documentar", "observada"] }, $or: [{ entregadaPor: yo }, { registradaPor: yo }] }, { projection: proy }).sort({ fechaEntrega: 1 }).limit(4).toArray(),
      don.find({ registradaPor: yo, estado: { $in: ["por_documentar", "observada"] } }, { projection: proy }).sort({ fechaRecepcion: 1 }).limit(4).toArray()
    ]);
    const tareas: Tarea[] = [
      ...asignadas.map(e => ({ id: String(e._id), tipo: "entregas" as const, codigo: e.codigo, titulo: `Llevar a ${nombre(e, "entregas")}`, detalle: e.lugar || "",
        fecha: iso(e.fechaProgramada), urgente: e.fechaProgramada < ahora, accion: "Iniciar viaje" })),
      ...[...mias.map(e => ({ d: e, tipo: "entregas" as const })), ...misDon.map(d => ({ d, tipo: "donaciones" as const }))].map(({ d, tipo }) => ({
        id: String(d._id), tipo, codigo: d.codigo, titulo: d.estado === "observada" ? "Corregir lo que observó administración" : "Subir fotos y enviar a revisión",
        detalle: nombre(d, tipo), fecha: iso(tipo === "entregas" ? d.fechaEntrega : d.fechaRecepcion), urgente: d.estado === "observada", accion: d.estado === "observada" ? "Corregir" : "Documentar" }))
    ];
    return { titulo: "Tus tareas de hoy", descripcion: "Entregas que te asignaron y expedientes tuyos que falta documentar.", tareas,
      vacio: "No tienes entregas asignadas ni expedientes pendientes. Si llega una donación, regístrala desde el botón de arriba.",
      cifras: [
        { etiqueta: "Entregas asignadas", valor: await ent.countDocuments({ estado: "programada", responsablePrevistoId: yo }), enlace: "/entregas?estado=programada", tono: "azul" },
        { etiqueta: "Por documentar", valor: await ent.countDocuments({ estado: "por_documentar", entregadaPor: yo }) + await don.countDocuments({ registradaPor: yo, estado: "por_documentar" }), enlace: "/alertas", tono: "maiz" },
        { etiqueta: "Con observaciones", valor: await ent.countDocuments({ estado: "observada", entregadaPor: yo }) + await don.countDocuments({ registradaPor: yo, estado: "observada" }), enlace: "/alertas?grupo=observada", tono: "rojo" },
        { etiqueta: "Completadas por ti", valor: await ent.countDocuments({ estado: "completada", entregadaPor: yo }) + await don.countDocuments({ registradaPor: yo, estado: "completada" }), enlace: "/entregas?estado=completada", tono: "verde" }
      ] };
  }

  if (u.rol === "coordinador") {
    const [proximas, reasignar, atrasadas, sinResponsable, documentar] = await Promise.all([
      ent.find({ estado: "programada", fechaProgramada: { $lte: en7 } }, { projection: { ...proy, responsablePrevistoId: 1 } }).sort({ fechaProgramada: 1 }).limit(6).toArray(),
      ent.countDocuments({ estado: "programada", requiereReasignacion: true }),
      ent.countDocuments({ estado: "programada", fechaProgramada: { $lt: ahora } }),
      ent.countDocuments({ estado: "programada", responsablePrevistoId: { $exists: false } }),
      ent.countDocuments({ estado: "por_documentar" })
    ]);
    return { titulo: "Planificación de la semana", descripcion: "Entregas de los próximos 7 días y las que necesitan una decisión de coordinación.",
      vacio: "No hay entregas programadas para esta semana. Revisa los lotes que vencen pronto y programa una.",
      tareas: proximas.map(e => ({ id: String(e._id), tipo: "entregas" as const, codigo: e.codigo, titulo: nombre(e, "entregas"),
        detalle: e.requiereReasignacion ? "Requiere reasignar lotes" : e.lugar || "", fecha: iso(e.fechaProgramada),
        urgente: e.requiereReasignacion === true || e.fechaProgramada < ahora, accion: e.requiereReasignacion ? "Reasignar" : e.fechaProgramada < ahora ? "Reprogramar" : "Ver" })),
      cifras: [
        { etiqueta: "Programadas (7 días)", valor: proximas.length, enlace: "/entregas?estado=programada", tono: "azul" },
        { etiqueta: "Fecha superada", valor: atrasadas, enlace: "/entregas?estado=programada", tono: "rojo" },
        { etiqueta: "Requieren reasignar", valor: reasignar + sinResponsable, enlace: "/entregas?estado=programada", tono: "maiz" },
        { etiqueta: "Equipo documentando", valor: documentar, enlace: "/entregas?estado=por_documentar", tono: "verde" }
      ] };
  }

  const [revDon, revEnt, sin2fa, activos, observadas] = await Promise.all([
    don.find({ estado: "recibida" }, { projection: proy }).sort({ fechaRecepcion: 1 }).limit(4).toArray(),
    ent.find({ estado: "entregada" }, { projection: proy }).sort({ fechaEntrega: 1 }).limit(4).toArray(),
    bd.collection("voluntarios").countDocuments({ activo: true, "dosPasos.activo": { $ne: true } }),
    bd.collection("voluntarios").countDocuments({ activo: true }),
    don.countDocuments({ estado: "observada" }).then(async n => n + await ent.countDocuments({ estado: "observada" }))
  ]);
  const tareas: Tarea[] = [...revDon.map(d => ({ d, tipo: "donaciones" as const })), ...revEnt.map(d => ({ d, tipo: "entregas" as const }))]
    .map(({ d, tipo }) => ({ id: String(d._id), tipo, codigo: d.codigo, titulo: `${tipo === "donaciones" ? "Recepción de" : "Entrega a"} ${nombre(d, tipo)}`,
      detalle: "Enviada a revisión", fecha: iso(tipo === "donaciones" ? d.fechaRecepcion : d.fechaEntrega), urgente: false, accion: "Revisar" }))
    .sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""));
  const porRevisar = await don.countDocuments({ estado: "recibida" }) + await ent.countDocuments({ estado: "entregada" });
  return { titulo: "Bandeja de revisión", descripcion: "Expedientes que esperan tu aprobación, de los más antiguos a los más recientes, y el estado de seguridad del equipo.",
    tareas, vacio: "No hay expedientes esperando revisión. Todo lo enviado ya fue aprobado u observado.",
    cifras: [
      { etiqueta: "Por revisar", valor: porRevisar, enlace: "/alertas?grupo=por_revisar", tono: "rojo" },
      { etiqueta: "Devueltos con observación", valor: observadas, enlace: "/alertas?grupo=observada", tono: "maiz" },
      { etiqueta: "Cuentas activas", valor: activos, enlace: "/usuarios", tono: "azul" },
      { etiqueta: "Sin verificación en dos pasos", valor: sin2fa, enlace: "/usuarios", tono: sin2fa ? "rojo" : "verde" }
    ] };
}
