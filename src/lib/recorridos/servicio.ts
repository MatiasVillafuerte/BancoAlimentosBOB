import "server-only";
import { ObjectId, type Db } from "mongodb";
import type { UsuarioPublico } from "../auth/types";
import { alcanceOperaciones } from "../operaciones/modelo";
import { ErrorRegistro, validar } from "../registros/modelo";
import { distanciaTotal, limpiarPuntos, MAX_PUNTOS, recorridoSchema, type PuntoRecorrido, type VistaRecorrido } from "./modelo";

const ACTIVAS = ["programada", "por_documentar"];

export class ServicioRecorridos {
  constructor(private readonly bd: Db, private readonly reloj = () => new Date()) {}
  private async entrega(u: UsuarioPublico, id: string) {
    if (!/^[a-f\d]{24}$/i.test(id)) throw new ErrorRegistro("No encontramos la entrega.", 404);
    const e = await this.bd.collection("entregas").findOne({ _id: new ObjectId(id), ...alcanceOperaciones(u, "entregas") }, { projection: { estado: 1, codigo: 1 } });
    if (!e) throw new ErrorRegistro("No encontramos una entrega disponible para tu cuenta.", 404);
    return e;
  }
  async leer(u: UsuarioPublico, id: string): Promise<VistaRecorrido> {
    const e = await this.entrega(u, id);
    const r = await this.bd.collection("recorridos").findOne({ entregaId: e._id });
    if (!r) return { estado: "sin_iniciar", iniciadoEn: null, finalizadoEn: null, responsable: null, propio: false, puntos: [], metros: 0, minutos: 0 };
    const puntos = limpiarPuntos((r.puntos || []) as PuntoRecorrido[]).map(p => ({ lat: p.lat, lng: p.lng, t: p.t }));
    const persona = r.responsableId instanceof ObjectId ? await this.bd.collection("voluntarios").findOne({ _id: r.responsableId }, { projection: { nombre: 1 } }) : null;
    const fin = r.finalizadoEn instanceof Date ? r.finalizadoEn : null;
    const ultimo = puntos.length ? puntos[puntos.length - 1].t : null;
    return { estado: fin ? "finalizado" : "en_curso", iniciadoEn: r.iniciadoEn instanceof Date ? r.iniciadoEn.toISOString() : null, finalizadoEn: fin?.toISOString() ?? null,
      responsable: persona?.nombre ? String(persona.nombre) : null, propio: String(r.responsableId) === u.id, puntos, metros: Math.round(distanciaTotal(puntos)),
      minutos: puntos.length > 1 && ultimo ? Math.round((ultimo - puntos[0].t) / 60000) : 0 };
  }
  async registrar(u: UsuarioPublico, id: string, entrada: unknown) {
    const d = validar(recorridoSchema, entrada), e = await this.entrega(u, id), ahora = this.reloj();
    const cuenta = await this.bd.collection("voluntarios").findOne({ _id: new ObjectId(u.id), activo: true, rol: u.rol }, { projection: { _id: 1 } });
    if (!cuenta) throw new ErrorRegistro("Tu cuenta ya no tiene permiso para realizar esta acción.", 403);
    const col = this.bd.collection("recorridos"), actual = await col.findOne({ entregaId: e._id }, { projection: { finalizadoEn: 1, responsableId: 1, total: 1 } });
    if (d.accion === "iniciar") {
      if (!ACTIVAS.includes(e.estado)) throw new ErrorRegistro("Solo se graba el viaje de una entrega programada o recién entregada.", 409);
      if (actual?.finalizadoEn) throw new ErrorRegistro("El viaje de esta entrega ya terminó. El recorrido grabado no se reemplaza.", 409);
      if (actual) return { ok: true };
      await col.updateOne({ entregaId: e._id }, { $setOnInsert: { entregaId: e._id, codigo: e.codigo, responsableId: new ObjectId(u.id),
        iniciadoEn: ahora, puntos: [], total: 0 } }, { upsert: true });
      return { ok: true };
    }
    if (!actual) throw new ErrorRegistro("Primero inicia el viaje.", 409);
    if (actual.finalizadoEn) throw new ErrorRegistro("El viaje de esta entrega ya terminó.", 409);
    if (String(actual.responsableId) !== u.id) throw new ErrorRegistro("Solo quien inició el viaje puede grabarlo o terminarlo.", 403);
    if (d.accion === "finalizar") { await col.updateOne({ _id: actual._id, finalizadoEn: { $exists: false } }, { $set: { finalizadoEn: ahora } }); return { ok: true }; }
    const limite = ahora.getTime() + 5 * 60_000, validos = d.puntos.filter(p => p.t <= limite);
    if ((actual.total || 0) + validos.length > MAX_PUNTOS) throw new ErrorRegistro("El viaje alcanzó el máximo de puntos. Termínalo para conservarlo.", 409);
    await col.updateOne({ _id: actual._id }, { $push: { puntos: { $each: validos } }, $inc: { total: validos.length }, $set: { actualizadoEn: ahora } } as never);
    return { ok: true, guardados: validos.length };
  }
}
