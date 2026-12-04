import { ObjectId, type Db, type Document, type MongoClient, type ClientSession } from "mongodb";
import type { UsuarioPublico } from "../auth/types";
import { alcanceOperaciones } from "../operaciones/modelo";
import { ErrorRegistro } from "../registros/modelo";
import { ejecutarTransaccion } from "../transacciones";
import { ultimosMeses } from "../meses";
import { agruparCantidades, cantidadesMovimiento, periodoInforme, resumenOperaciones } from "./modelo";

const proyeccion = { codigo: 1, estado: 1, fechaRecepcion: 1, fechaEntrega: 1, fechaProgramada: 1, items: 1,
  pesoTotalKg: 1, beneficiariosAtendidos: 1, revision: 1, versionDatos: 1, "organizacion.nombre": 1 };
const camposMovimiento = { loteId: 1, entregaId: 1, origenId: 1, tipo: 1, cantidad: 1, unidad: 1 };
const redondearKg = (n: number) => Math.round(n * 10) / 10;
export class ConsultasInformes {
  constructor(private readonly cliente: MongoClient, private readonly bd: Db, private readonly reloj = () => new Date()) {}
  private async vigencia(u: UsuarioPublico, session: ClientSession) {
    if (!await this.bd.collection("voluntarios").findOne({ _id: new ObjectId(u.id), activo: true, rol: u.rol }, { session, projection: { _id: 1 } })) throw new ErrorRegistro("Tu cuenta ya no tiene acceso. Inicia sesión nuevamente.", 403);
  }
  async resumen(u: UsuarioPublico, params: URLSearchParams) {
    const periodo = periodoInforme(params, this.reloj());
    return ejecutarTransaccion(this.cliente, async session => {
      await this.vigencia(u, session);
      const secciones = [];
      for (const tipo of ["donaciones", "entregas"] as const) {
        const entrega = tipo === "entregas", fecha = entrega ? "fechaEntrega" : "fechaRecepcion";
        const operaciones = await this.bd.collection(tipo).find({ ...alcanceOperaciones(u, tipo),
          [fecha]: { $gte: periodo.inicio, $lt: periodo.fin } }, { session, projection: proyeccion }).limit(501).toArray();
        if (operaciones.length > 500) throw new ErrorRegistro("Hay más de 500 operaciones por sección. Reduce el período para obtener el informe completo.");
        const lotes = await this.bd.collection("lotes").find(entrega ? { _id: { $in: operaciones.flatMap(o => (o.items || []).map((i: Document) => i.loteId)) } } :
          { donacionId: { $in: operaciones.map(o => o._id) } }, { session, projection: { producto: 1, donacionId: 1 } }).limit(15001).toArray();
        if (lotes.length > 15000) throw new ErrorRegistro("Reduce el período: supera los 15000 lotes admitidos por informe.");
        const originales = await this.bd.collection("movimientos").find({ tipo: entrega ? "entrega" : "recepcion",
          ...(entrega ? { entregaId: { $in: operaciones.map(o => o._id) } } : { loteId: { $in: lotes.map(l => l._id) } }) },
          { session, projection: camposMovimiento }).limit(15001).toArray();
        if (originales.length > 15000) throw new ErrorRegistro("Reduce el período: demasiados movimientos originales.");
        const relacionados = await this.relacionados(originales, session);
        const conMovimiento = new Set(originales.map(m => entrega ? `${m.entregaId}:${m.loteId}` : String(m.loteId)));
        const faltantes = entrega ? operaciones.reduce((n, o) => n + (o.items || []).filter((i: Document) => i.cantidadEntregada > 0 &&
          !conMovimiento.has(`${o._id}:${i.loteId}`)).length, 0) : lotes.filter(l => !conMovimiento.has(String(l._id))).length;
        secciones.push({ tipo, ...resumenOperaciones(operaciones, entrega), cantidades: agruparCantidades(originales, relacionados, lotes), lineasSinMovimiento: faltantes });
      }
      return { desde: periodo.desde, hasta: periodo.hasta, consultadoEn: this.reloj().toISOString(),
        alcance: u.rol === "administrador" ? "Todas las operaciones" : u.rol === "coordinador" ? "Tus recepciones y todas las entregas" : "Tus recepciones y las entregas propias, asignadas o realizadas", secciones };
    });
  }
  // Gráficos del informe: kilos y atenciones por mes (últimos 6 meses) y entregas por organización.
  async graficos(u: UsuarioPublico) {
    const meses = ultimosMeses(this.reloj());
    const desde = new Date(`${meses[0].clave}-01T04:00:00Z`);
    const zona = "America/La_Paz";
    return ejecutarTransaccion(this.cliente, async session => {
      await this.vigencia(u, session);
      const porMes = (campo: string) => [{ $group: { _id: { $dateToString: { format: "%Y-%m", date: "$" + campo, timezone: zona } },
        kg: { $sum: { $ifNull: ["$pesoTotalKg", 0] } } } }];
      const recibidos = await this.bd.collection("donaciones").aggregate<{ _id: string; kg: number }>([
        { $match: { ...alcanceOperaciones(u, "donaciones"), fechaRecepcion: { $gte: desde } } }, ...porMes("fechaRecepcion")], { session }).toArray();
      const entregados = await this.bd.collection("entregas").aggregate<{ _id: string; kg: number; atenciones: number; entregas: number }>([
        { $match: { ...alcanceOperaciones(u, "entregas"), fechaEntrega: { $type: "date", $gte: desde } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$fechaEntrega", timezone: zona } },
          kg: { $sum: { $ifNull: ["$pesoTotalKg", 0] } }, atenciones: { $sum: { $ifNull: ["$beneficiariosAtendidos", 0] } }, entregas: { $sum: 1 } } }], { session }).toArray();
      const porOrganizacion = await this.bd.collection("entregas").aggregate<{ _id: string; entregas: number; kg: number }>([
        { $match: { ...alcanceOperaciones(u, "entregas"), fechaEntrega: { $type: "date", $gte: desde } } },
        { $group: { _id: { $ifNull: ["$organizacion.nombre", "Sin organización"] }, entregas: { $sum: 1 }, kg: { $sum: { $ifNull: ["$pesoTotalKg", 0] } } } },
        { $sort: { entregas: -1, kg: -1 } }, { $limit: 8 }], { session }).toArray();
      const r = new Map(recibidos.map(x => [x._id, x.kg])), e = new Map(entregados.map(x => [x._id, x]));
      return {
        meses: meses.map(m => ({ ...m, recibidos: redondearKg(r.get(m.clave) || 0), entregados: redondearKg(e.get(m.clave)?.kg || 0),
          atenciones: e.get(m.clave)?.atenciones || 0, entregas: e.get(m.clave)?.entregas || 0 })),
        organizaciones: porOrganizacion.map(o => ({ nombre: o._id, entregas: o.entregas, kg: redondearKg(o.kg) }))
      };
    });
  }
  private async relacionados(originales: Document[], session: ClientSession) {
    const r = await this.bd.collection("movimientos").find({ origenId: { $in: originales.map(m => m._id) } }, { session, projection: camposMovimiento }).limit(60001).toArray();
    if (r.length > 60000) throw new ErrorRegistro("La consulta supera el límite de 60000 movimientos relacionados. Reduce el período.");
    return r;
  }
  // Arma la respuesta de trazabilidad con los datos ya leídos. La usan las dos versiones de la consulta.
  private armarTrazabilidad(e: Document, lotes: Document[], donaciones: Document[], convenios: Document[], movimientos: Document[], relacionados: Document[]) {
    const t = e.transporte, f = e.firmaRecepcion;
    const llegada = { lugar: typeof e.lugar === "string" ? e.lugar : null, recibidoPor: typeof e.recibidoPor === "string" && e.recibidoPor ? e.recibidoPor : null,
      transporte: t && typeof t === "object" ? { tipo: String(t.tipo || ""), placa: t.placa ? String(t.placa) : null, conductor: t.conductor ? String(t.conductor) : null } : null,
      firma: f?.firmante ? { firmante: String(f.firmante), fecha: f.registradaEn instanceof Date ? f.registradaEn.toISOString() : null } : null };
    return { id: String(e._id), codigo: e.codigo as string, estado: e.estado as string, organizacion: e.organizacion?.nombre as string, llegada,
      fecha: e.fechaEntrega instanceof Date ? e.fechaEntrega.toISOString() : null,
      lineas: ((e.items || []) as Document[]).map(i => {
        const l = lotes.find(l => String(l._id) === String(i.loteId));
        const d = l && donaciones.find(d => String(d._id) === String(l.donacionId));
        const c = d && convenios.find(c => String(c._id) === String(d.convenioId) && String(c.donanteId) === String(d.donante?.donanteId));
        const m = movimientos.find(m => String(m.loteId) === String(i.loteId));
        return { lote: l ? { id: String(l._id), codigo: l.codigo as string, producto: l.producto as string, zona: l.zona as string } : null,
          unidad: i.unidad as string, programada: i.cantidadProgramada as number | undefined,
          cantidades: m ? cantidadesMovimiento(m, relacionados) : null,
          salidaRegistrada: e.fechaEntrega instanceof Date ? (i.cantidadEntregada ?? null) as number | null : null,
          donacion: d ? { id: String(d._id), codigo: d.codigo as string, donante: d.donante?.nombre as string,
            fecha: d.fechaRecepcion instanceof Date ? d.fechaRecepcion.toISOString() : null, estado: d.estado as string,
            convenio: c ? { id: String(c._id), codigo: c.codigo as string, version: c.version as number } : null,
            convenioPendiente: !!d.convenioId && !c } : null };
      }) };
  }

  /** Versión nueva: una sola consulta (aggregate con $lookup) trae la entrega, sus lotes, donaciones, convenios y movimientos. */
  async trazabilidad(u: UsuarioPublico, codigo: string) {
    if (!/^[A-Z0-9-]{3,80}$/.test(codigo)) return null;
    return ejecutarTransaccion(this.cliente, async session => {
      await this.vigencia(u, session);
      const [e] = await this.bd.collection("entregas").aggregate([
        { $match: { codigo, ...alcanceOperaciones(u, "entregas") } },
        { $project: { ...proyeccion, transporte: 1, recibidoPor: 1, lugar: 1, "firmaRecepcion.firmante": 1, "firmaRecepcion.registradaEn": 1 } },
        { $lookup: { from: "lotes", localField: "items.loteId", foreignField: "_id", as: "lotes", pipeline: [
          { $project: { codigo: 1, producto: 1, unidad: 1, donacionId: 1, zona: 1 } },
          { $lookup: { from: "donaciones", localField: "donacionId", foreignField: "_id", as: "donaciones", pipeline: [
            { $match: alcanceOperaciones(u, "donaciones") },
            { $project: { codigo: 1, donante: 1, convenioId: 1, fechaRecepcion: 1, estado: 1 } },
            { $lookup: { from: "convenios", localField: "convenioId", foreignField: "_id", as: "convenios", pipeline: [
              { $project: { codigo: 1, version: 1, donanteId: 1 } }] } }] } }] } },
        { $lookup: { from: "movimientos", let: { id: "$_id" }, as: "movimientos", pipeline: [
          { $match: { $expr: { $eq: ["$entregaId", "$$id"] }, tipo: "entrega" } },
          { $project: camposMovimiento },
          { $lookup: { from: "movimientos", localField: "_id", foreignField: "origenId", as: "relacionados", pipeline: [{ $project: camposMovimiento }] } }] } }
      ], { session }).toArray();
      if (!e) return null;
      const lotes = e.lotes as Document[], donaciones = lotes.flatMap(l => l.donaciones as Document[]);
      const convenios = donaciones.flatMap(d => d.convenios as Document[]), movimientos = e.movimientos as Document[];
      return this.armarTrazabilidad(e, lotes, donaciones, convenios, movimientos, movimientos.flatMap(m => m.relacionados as Document[]));
    });
  }

  /** Versión anterior, paso a paso (varias consultas seguidas). Se conserva para comparar tiempos. */
  async trazabilidadPorPasos(u: UsuarioPublico, codigo: string) {
    if (!/^[A-Z0-9-]{3,80}$/.test(codigo)) return null;
    return ejecutarTransaccion(this.cliente, async session => {
      await this.vigencia(u, session);
      const e = await this.bd.collection("entregas").findOne({ codigo, ...alcanceOperaciones(u, "entregas") }, { session, projection: proyeccion });
      if (!e) return null;
      const extra = await this.bd.collection("entregas").findOne({ _id: e._id }, { session, projection: {
        transporte: 1, recibidoPor: 1, lugar: 1, "firmaRecepcion.firmante": 1, "firmaRecepcion.registradaEn": 1 } });
      const lotes = await this.bd.collection("lotes").find({ _id: { $in: (e.items || []).map((i: Document) => i.loteId) } },
        { session, projection: { codigo: 1, producto: 1, unidad: 1, donacionId: 1, zona: 1 } }).toArray();
      const donaciones = await this.bd.collection("donaciones").find({ _id: { $in: lotes.map(l => l.donacionId) }, ...alcanceOperaciones(u, "donaciones") },
        { session, projection: { codigo: 1, donante: 1, convenioId: 1, fechaRecepcion: 1, estado: 1 } }).toArray();
      const convenios = await this.bd.collection("convenios").find({ _id: { $in: donaciones.map(d => d.convenioId).filter(id => id instanceof ObjectId) } },
        { session, projection: { codigo: 1, version: 1, donanteId: 1 } }).toArray();
      const movimientos = await this.bd.collection("movimientos").find({ entregaId: e._id, tipo: "entrega" }, { session, projection: camposMovimiento }).toArray();
      const relacionados = await this.relacionados(movimientos, session);
      return this.armarTrazabilidad({ ...e, ...extra }, lotes, donaciones, convenios, movimientos, relacionados);
    });
  }
}
