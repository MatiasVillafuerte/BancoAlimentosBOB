import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { obtenerBase } from "../db";
import { ErrorAcceso, huellaToken } from "./core";
import { enlaceOtpauth, nuevoSecreto, pasoDelCodigo } from "./totp";
import type { UsuarioAutenticacion } from "./types";

// Verificación en dos pasos. Se guarda dentro de cada cuenta de voluntarios:
//   dosPasos:        { activo, secreto, activadoEn, ultimoPaso } o { pendiente } mientras se configura
//   dosPasosDesafio: { tokenHash, expiraEn, intentos } entre la contraseña correcta y el código
// El desafío dura 5 minutos y admite 5 códigos; luego hay que volver a escribir la contraseña.

const DURACION_DESAFIO_MS = 5 * 60 * 1000;
const MAX_INTENTOS_CODIGO = 5;
const codigoValido = (v: unknown): v is string => typeof v === "string" && /^\d{6}$/.test(v.replace(/\s/g, ""));
const limpiar = (v: string) => v.replace(/\s/g, "");

async function voluntarios() {
  return (await obtenerBase()).collection("voluntarios");
}

export async function estadoDosPasos(id: string) {
  const u = await (await voluntarios()).findOne({ _id: new ObjectId(id) }, { projection: { "dosPasos.activo": 1, "dosPasos.activadoEn": 1 } });
  return { activo: Boolean(u?.dosPasos?.activo), activadoEn: u?.dosPasos?.activadoEn instanceof Date ? u.dosPasos.activadoEn : null };
}

// Genera una clave nueva que todavía no protege nada: se activa al confirmar un código.
export async function iniciarConfiguracion(usuario: { id: string; email: string }) {
  const secreto = nuevoSecreto();
  const r = await (await voluntarios()).updateOne({ _id: new ObjectId(usuario.id), activo: true, "dosPasos.activo": { $ne: true } },
    { $set: { dosPasos: { activo: false, pendiente: secreto } } });
  if (r.matchedCount !== 1) throw new ErrorAcceso("codigo");
  return { secreto, enlace: enlaceOtpauth(usuario.email, secreto) };
}

export async function confirmarConfiguracion(id: string, codigo: unknown, ahora = new Date()) {
  if (!codigoValido(codigo)) throw new ErrorAcceso("codigo");
  const coleccion = await voluntarios();
  const u = await coleccion.findOne({ _id: new ObjectId(id), activo: true, "dosPasos.activo": false });
  const secreto = u?.dosPasos?.pendiente;
  const paso = typeof secreto === "string" ? pasoDelCodigo(secreto, limpiar(codigo), ahora) : null;
  if (paso === null) throw new ErrorAcceso("codigo");
  const r = await coleccion.updateOne({ _id: new ObjectId(id), "dosPasos.pendiente": secreto },
    { $set: { dosPasos: { activo: true, secreto, activadoEn: ahora, ultimoPaso: paso } } });
  if (r.matchedCount !== 1) throw new ErrorAcceso("codigo");
}

export async function desactivarDosPasos(id: string, codigo: unknown, ahora = new Date()) {
  if (!codigoValido(codigo)) throw new ErrorAcceso("codigo");
  const coleccion = await voluntarios();
  const u = await coleccion.findOne({ _id: new ObjectId(id), activo: true, "dosPasos.activo": true });
  const paso = u ? pasoDelCodigo(u.dosPasos.secreto, limpiar(codigo), ahora, u.dosPasos.ultimoPaso ?? -1) : null;
  if (paso === null) throw new ErrorAcceso("codigo");
  await coleccion.updateOne({ _id: new ObjectId(id) }, { $unset: { dosPasos: "", dosPasosDesafio: "" } });
}

// Tras una contraseña correcta: entrega un desafío de un solo uso en lugar de la sesión.
export async function crearDesafio(id: string, ahora = new Date()) {
  const token = randomBytes(32).toString("base64url");
  await (await voluntarios()).updateOne({ _id: new ObjectId(id) },
    { $set: { dosPasosDesafio: { tokenHash: huellaToken(token), expiraEn: new Date(ahora.getTime() + DURACION_DESAFIO_MS), intentos: 0 } } });
  return id + "." + token;
}

// Comprueba el código del desafío. Si es correcto devuelve la cuenta para abrir la sesión.
export async function resolverDesafio(desafio: unknown, codigo: unknown, ahora = new Date()): Promise<UsuarioAutenticacion> {
  const partes = typeof desafio === "string" ? /^([a-f0-9]{24})\.([A-Za-z0-9_-]{43})$/.exec(desafio) : null;
  if (!partes || !codigoValido(codigo)) throw new ErrorAcceso("codigo");
  const coleccion = await voluntarios();
  // Filtro e incremento juntos: no se pueden probar más de cinco códigos por desafío.
  const u = await coleccion.findOneAndUpdate({
    _id: new ObjectId(partes[1]), activo: true, "dosPasos.activo": true,
    "dosPasosDesafio.tokenHash": huellaToken(partes[2]), "dosPasosDesafio.expiraEn": { $gt: ahora },
    "dosPasosDesafio.intentos": { $lt: MAX_INTENTOS_CODIGO },
  }, { $inc: { "dosPasosDesafio.intentos": 1 } }, { returnDocument: "after" });
  if (!u) throw new ErrorAcceso("codigo");
  const anterior = u.dosPasos.ultimoPaso ?? -1;
  const paso = pasoDelCodigo(u.dosPasos.secreto, limpiar(codigo), ahora, anterior);
  if (paso === null) throw new ErrorAcceso("codigo");
  // Guardar el paso usado impide repetir el mismo código, incluso con dos solicitudes simultáneas.
  const r = await coleccion.updateOne({ _id: u._id, "dosPasos.ultimoPaso": u.dosPasos.ultimoPaso ?? { $exists: false } },
    { $set: { "dosPasos.ultimoPaso": paso }, $unset: { dosPasosDesafio: "" } });
  if (r.matchedCount !== 1) throw new ErrorAcceso("codigo");
  return { id: u._id.toHexString(), nombre: u.nombre, email: u.email, telefono: u.telefono, rol: u.rol, activo: u.activo, passwordHash: u.passwordHash };
}
