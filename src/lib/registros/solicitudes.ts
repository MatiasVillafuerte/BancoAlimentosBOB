import "server-only";
import type { Db } from "mongodb";
import { crearHash } from "../auth/password";
import { ErrorRegistro, solicitudSchema, validar } from "./modelo";

const MAX_PENDIENTES = 50;

/**
 * Registro público: guarda la persona o la entidad como "pendiente" (inactiva).
 * Nadie entra al sistema ni puede recibir donaciones o entregas hasta que el equipo la apruebe.
 * Si el correo ya existe se responde igual, para no revelar qué correos tienen cuenta.
 */
export async function registrarSolicitud(bd: Db, entrada: unknown, ahora = new Date()) {
  const d = validar(solicitudSchema, entrada);
  if (d.sitioWeb) return; // campo trampa: solo lo llenan los programas automáticos
  const coleccion = d.tipo === "voluntario" ? "voluntarios" : d.tipo === "donante" ? "donantes" : "organizaciones";
  const pendientes = await bd.collection(coleccion).countDocuments({ "solicitud.estado": "pendiente" });
  if (pendientes >= MAX_PENDIENTES) throw new ErrorRegistro("Hay muchas solicitudes por revisar. Inténtalo más tarde o llama al Banco de Alimentos.", 429);
  const solicitud = { tipo: d.tipo, estado: "pendiente", fecha: ahora, correo: d.email, ...(d.nota ? { nota: d.nota } : {}) };
  const base = { modeloVersion: 2, versionDatos: 1, solicitud };
  if (d.tipo === "voluntario") {
    if (await bd.collection("voluntarios").findOne({ email: d.email }, { projection: { _id: 1 } })) return;
    try {
      await bd.collection("voluntarios").insertOne({ ...base, nombre: d.nombre, email: d.email, telefono: d.telefono, rol: "voluntario", activo: false,
        passwordHash: await crearHash(d.password), passwordActualizadaEn: ahora, sesiones: [] });
    } catch (e) { if ((e as { code?: number }).code !== 11000) throw e; }
  } else if (d.tipo === "donante") {
    await bd.collection("donantes").insertOne({ ...base, tipo: d.tipoDonante, nombre: d.nombre, ...(d.nit ? { nit: d.nit } : {}), ...(d.direccion ? { direccion: d.direccion } : {}),
      contacto: { ...(d.contacto ? { nombre: d.contacto } : {}), telefono: d.telefono, email: d.email }, fechaRegistro: ahora, activo: false });
  } else {
    await bd.collection("organizaciones").insertOne({ ...base, nombre: d.nombre, tipo: d.tipoOrganizacion, direccion: d.direccion, zona: d.zona,
      responsable: { nombre: d.contacto, telefono: d.telefono }, poblacion: { ninos: 0, adultosMayores: 0, total: d.personas }, activa: false });
  }
}
