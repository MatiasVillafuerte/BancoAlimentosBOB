import "server-only";
import { obtenerBase } from "./db";
import type { UsuarioPublico } from "./auth/types";
import { alcanceOperaciones } from "./operaciones/modelo";

const ZONA = "America/La_Paz";
export const ZONAS = [
  { id: "Z1", nombre: "Secos" }, { id: "Z2", nombre: "Panificados" },
  { id: "Z3", nombre: "Refrigerados" }, { id: "Z4", nombre: "No alimentos" }
];

export type MesActividad = { clave: string; etiqueta: string; donaciones: number; entregas: number };
export type PuntoLinea = { id: string; codigo: string; tipo: "donacion" | "entrega"; fecha: string };
export type LotePorVencer = { id: string; codigo: string; producto: string; enBodega: number; unidad: string; zona: string; vence: string; dias: number };

// Clave "AAAA-MM" de los últimos seis meses, en hora de Bolivia.
function ultimosMeses(ahora: Date) {
  const partes = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: ZONA }).format(ahora).split("-");
  let anio = Number(partes[0]), mes = Number(partes[1]);
  const meses: { clave: string; etiqueta: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const fecha = new Date(Date.UTC(anio, mes - 1, 15));
    meses.unshift({ clave: `${anio}-${String(mes).padStart(2, "0")}`,
      etiqueta: new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" }).format(fecha).replace(".", "") });
    mes--; if (mes === 0) { mes = 12; anio--; }
  }
  return meses;
}

export async function consultarPanel(usuario: UsuarioPublico) {
  const bd = await obtenerBase();
  const ahora = new Date();
  const en30 = new Date(ahora.getTime() + 30 * 86400000);
  const hace90 = new Date(ahora.getTime() - 90 * 86400000);
  const meses = ultimosMeses(ahora);
  const desde = new Date(`${meses[0].clave}-01T04:00:00Z`);
  const filtro = alcanceOperaciones(usuario);
  const filtroEntregas = alcanceOperaciones(usuario, "entregas");
  const porMes = (campo: string) => [{ $group: { _id: { $dateToString: { format: "%Y-%m", date: campo, timezone: ZONA } }, n: { $sum: 1 } } }];
  const loteApto = { estado: { $nin: ["descartado", "vencido"] }, cantidadEnBodega: { $gt: 0 },
    $or: [{ fechaVencimiento: { $exists: false } }, { fechaVencimiento: null }, { fechaVencimiento: { $gte: ahora } }] };
  const contar = (col: string, f: object) => bd.collection(col).countDocuments(f);

  const [donaciones, entregas, porDocumentarD, porDocumentarE, porRevisarD, porRevisarE, observadasD, observadasE,
    completadasD, completadasE, programadas, donacionesMes, entregasMes, zonas, porVencer, porVencerTotal, vencidosConSaldo, organizaciones, atenciones, lotesTotal, entregasRealizadas, categorias, lineaD, lineaE] = await Promise.all([
    contar("donaciones", filtro),
    contar("entregas", filtroEntregas),
    contar("donaciones", { ...filtro, estado: "por_documentar" }),
    contar("entregas", { ...filtroEntregas, estado: "por_documentar" }),
    contar("donaciones", { ...filtro, estado: "recibida" }),
    contar("entregas", { ...filtroEntregas, estado: "entregada" }),
    contar("donaciones", { ...filtro, estado: "observada" }),
    contar("entregas", { ...filtroEntregas, estado: "observada" }),
    contar("donaciones", { ...filtro, estado: "completada" }),
    contar("entregas", { ...filtroEntregas, estado: "completada" }),
    contar("entregas", { ...filtroEntregas, estado: "programada" }),
    bd.collection("donaciones").aggregate<{ _id: string; n: number }>([{ $match: { ...filtro, fechaRecepcion: { $gte: desde } } }, ...porMes("$fechaRecepcion")]).toArray(),
    bd.collection("entregas").aggregate<{ _id: string; n: number }>([{ $match: { ...filtroEntregas, fechaEntrega: { $type: "date", $gte: desde } } }, ...porMes("$fechaEntrega")]).toArray(),
    bd.collection("lotes").aggregate<{ _id: string; lotes: number }>([{ $match: loteApto }, { $group: { _id: "$zona", lotes: { $sum: 1 } } }]).toArray(),
    bd.collection("lotes").find({ ...loteApto, fechaVencimiento: { $gte: ahora, $lte: en30 } },
      { projection: { codigo: 1, producto: 1, cantidadEnBodega: 1, unidad: 1, zona: 1, fechaVencimiento: 1 } }).sort({ fechaVencimiento: 1, codigo: 1 }).limit(5).toArray(),
    contar("lotes", { ...loteApto, fechaVencimiento: { $gte: ahora, $lte: en30 } }),
    contar("lotes", { estado: { $ne: "descartado" }, cantidadEnBodega: { $gt: 0 }, fechaVencimiento: { $lt: ahora } }),
    contar("organizaciones", { activa: true }),
    bd.collection("entregas").aggregate<{ total: number }>([{ $match: { ...filtroEntregas, fechaEntrega: { $type: "date" } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$beneficiariosAtendidos", 0] } } } }]).toArray(),
    bd.collection("lotes").countDocuments({}),
    contar("entregas", { ...filtroEntregas, fechaEntrega: { $type: "date" } }),
    bd.collection("lotes").aggregate<{ _id: string; lotes: number }>([{ $match: loteApto }, { $group: { _id: "$categoria", lotes: { $sum: 1 } } }, { $sort: { lotes: -1 } }]).toArray(),
    bd.collection("donaciones").find({ ...filtro, fechaRecepcion: { $gte: hace90 } }, { projection: { codigo: 1, fechaRecepcion: 1 } }).sort({ fechaRecepcion: 1 }).limit(100).toArray(),
    bd.collection("entregas").find({ ...filtroEntregas, fechaEntrega: { $type: "date", $gte: hace90 } }, { projection: { codigo: 1, fechaEntrega: 1 } }).sort({ fechaEntrega: 1 }).limit(100).toArray()
  ]);

  const d = new Map(donacionesMes.map(x => [x._id, x.n])), e = new Map(entregasMes.map(x => [x._id, x.n]));
  const actividad: MesActividad[] = meses.map(m => ({ ...m, donaciones: d.get(m.clave) || 0, entregas: e.get(m.clave) || 0 }));
  const z = new Map(zonas.map(x => [x._id, x.lotes]));

  return {
    donaciones, entregas, programadas,
    porDocumentar: porDocumentarD + porDocumentarE,
    porRevisar: porRevisarD + porRevisarE,
    observadas: observadasD + observadasE,
    completadas: completadasD + completadasE,
    actividad,
    zonas: ZONAS.map(x => ({ ...x, lotes: z.get(x.id) || 0 })),
    lotesConSaldo: zonas.reduce((s, x) => s + x.lotes, 0),
    porVencer: porVencer.map(l => ({ id: String(l._id), codigo: l.codigo, producto: l.producto, enBodega: l.cantidadEnBodega, unidad: l.unidad, zona: l.zona,
      vence: (l.fechaVencimiento as Date).toISOString(), dias: Math.ceil(((l.fechaVencimiento as Date).getTime() - ahora.getTime()) / 86400000) })) as LotePorVencer[],
    porVencerTotal, vencidosConSaldo, organizaciones,
    atenciones: atenciones[0]?.total || 0,
    lotesTotal, entregasRealizadas,
    categorias: categorias.map(c => ({ nombre: String(c._id || "otro"), lotes: c.lotes })),
    linea: {
      desde: hace90.toISOString(), hasta: ahora.toISOString(),
      puntos: [
        ...lineaD.map(d => ({ id: String(d._id), codigo: d.codigo, tipo: "donacion" as const, fecha: (d.fechaRecepcion as Date).toISOString() })),
        ...lineaE.map(e => ({ id: String(e._id), codigo: e.codigo, tipo: "entrega" as const, fecha: (e.fechaEntrega as Date).toISOString() })),
      ] as PuntoLinea[],
    },
  };
}
