import { MongoClient } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { crearHash } from "../src/lib/auth/password";

// Uso: npx tsx scripts/restablecer-admin.ts NUEVA_CONTRASENA
// Pone una contraseña nueva a la cuenta administradora y cierra sus sesiones.

const email = "admin.demo@example.com";
const nueva = process.argv[2];
const local = resolve(import.meta.dirname, "..", ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const uri = variables.MONGODB_URI;
const base = variables.MONGODB_DB;

async function main() {
  if (!nueva) throw new Error("Escribe la contraseña nueva después del comando.");
  if (!uri || base !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const voluntarios = cliente.db(base).collection("voluntarios");
    const ahora = new Date();
    const resultado = await voluntarios.updateOne(
      { email, rol: "administrador" },
      { $set: {
          passwordHash: await crearHash(nueva),
          passwordActualizadaEn: ahora,
          sesiones: [],
          acceso: { intentos: 0, ventanaDesde: ahora }
      } }
    );
    if (resultado.matchedCount !== 1) throw new Error("No se encontró la cuenta " + email);
    console.log("Contraseña cambiada para " + email + ". También se reinició el límite de intentos.");
  } finally {
    await cliente.close();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "No se pudo cambiar la contraseña.");
  process.exitCode = 1;
});
