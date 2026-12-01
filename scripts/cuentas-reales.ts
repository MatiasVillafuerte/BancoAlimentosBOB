import { MongoClient, ObjectId } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";
import { crearHash, MENSAJE_POLITICA, passwordValida } from "../src/lib/auth/password";

// Uso: npx tsx scripts/cuentas-reales.ts
// Crea (o actualiza) las cuentas de las integrantes con su rol. Las contraseñas se escriben
// en la terminal cuando el script las pide: no quedan en el código, en Git ni en el historial.
// Después, cada persona activa la verificación en dos pasos desde Mi cuenta.

const CUENTAS = [
  { email: "felipezkeyra@gmail.com", nombre: "Alaitz Keyra Felipez Ledezma", rol: "administrador" },
  { email: "keyrafelipez3@gmail.com", nombre: "Keyra Felipez (coordinación)", rol: "coordinador" },
  { email: "fla0037377@est.univalle.edu", nombre: "Estudiante Univalle", rol: "voluntario" },
];
const ROLES: Record<string, string> = { administrador: "Administración", coordinador: "Coordinación", voluntario: "Voluntariado" };

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const voluntarios = cliente.db("bab_donaciones").collection("voluntarios");
    const admin = await voluntarios.findOne({ rol: "administrador", activo: true }, { sort: { _id: 1 } });
    if (!admin) throw new Error("No hay una cuenta administradora activa para registrar el alta.");

    for (const c of CUENTAS) {
      console.log(`\n${c.email} · ${ROLES[c.rol]}`);
      let password = "";
      while (!password) {
        const p = await terminal.question("  Contraseña (Enter para saltar esta cuenta): ");
        if (!p) break;
        if (!passwordValida(p)) { console.log("  " + MENSAJE_POLITICA); continue; }
        if (await terminal.question("  Repite la contraseña: ") !== p) { console.log("  No coinciden. Inténtalo de nuevo."); continue; }
        password = p;
      }
      if (!password) { console.log("  Cuenta sin cambios."); continue; }
      const ahora = new Date(), passwordHash = await crearHash(password);
      const acceso = { passwordHash, passwordActualizadaEn: ahora, sesiones: [], acceso: { intentos: 0, ventanaDesde: ahora } };
      const existente = await voluntarios.findOne({ email: c.email });
      if (existente) {
        await voluntarios.updateOne({ _id: existente._id }, { $set: { rol: c.rol, activo: true, ...acceso } });
        console.log("  Cuenta actualizada.");
      } else {
        await voluntarios.insertOne({ _id: new ObjectId(), modeloVersion: 2, nombre: c.nombre, email: c.email, telefono: "Sin registrar",
          rol: c.rol, activo: true, registradaPor: admin._id, registradaEn: ahora, versionDatos: 1,
          historial: [{ accion: "cuenta_creada", usuarioId: admin._id, fecha: ahora, versionDatos: 1 }], ...acceso });
        console.log("  Cuenta creada.");
      }
    }
    console.log("\nListo. Ingresa con cada correo y activa la verificación en dos pasos en Mi cuenta.");
  } finally {
    terminal.close();
    await cliente.close();
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
