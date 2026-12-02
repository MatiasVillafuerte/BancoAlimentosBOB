import { MongoClient } from "mongodb";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { crearHash } from "../src/lib/auth/password";

// Uso: npx tsx scripts/cuentas-demo.ts
// Pone contraseñas nuevas a las cuentas de demostración (una por rol) y cierra sus sesiones.
// Las contraseñas se generan al azar y se guardan solo en .runtime/cuentas-demo.md, que Git ignora.

const CUENTAS = [
  { email: "admin.demo@example.com", rol: "administrador", prefijo: "Admin" },
  { email: "ana.demo@example.com", rol: "coordinador", prefijo: "Coordina" },
  { email: "luis.demo@example.com", rol: "voluntario", prefijo: "Voluntario" },
  { email: "carla.demo@example.com", rol: "voluntario", prefijo: "Voluntaria" },
];
const ROLES: Record<string, string> = { administrador: "Administración", coordinador: "Coordinación", voluntario: "Voluntariado" };

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};

// Ejemplo: Coordina-BAB-482913 (19 caracteres, el mínimo es 15).
const nuevaPassword = (prefijo: string) => `${prefijo}-BAB-${randomInt(100000, 1000000)}`;

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const filas: string[] = [];
  try {
    await cliente.connect();
    const voluntarios = cliente.db("bab_donaciones").collection("voluntarios");
    for (const c of CUENTAS) {
      const password = nuevaPassword(c.prefijo), ahora = new Date();
      const r = await voluntarios.updateOne({ email: c.email, rol: c.rol, activo: true }, { $set: {
        passwordHash: await crearHash(password), passwordActualizadaEn: ahora, sesiones: [], acceso: { intentos: 0, ventanaDesde: ahora },
      } });
      if (r.matchedCount !== 1) { console.log(`No se cambió ${c.email}: no existe, no está activa o su rol no es ${c.rol}.`); continue; }
      filas.push(`| ${ROLES[c.rol]} | ${c.email} | ${password} |`);
      console.log(`Contraseña nueva para ${c.email} (${ROLES[c.rol]}).`);
    }
  } finally {
    await cliente.close();
  }
  const carpeta = resolve(raiz, ".runtime");
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(resolve(carpeta, "cuentas-demo.md"), [
    "# Cuentas de demostración", "",
    `Generadas el ${new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" })}. Este archivo no se sube a Git.`, "",
    "| Rol | Correo | Contraseña |", "|---|---|---|", ...filas, "",
    "pedro.demo@example.com queda inactiva a propósito: sirve para mostrar que una cuenta desactivada no puede entrar.", "",
  ].join("\n"));
  console.log("\nListo. Abre .runtime/cuentas-demo.md para ver las contraseñas.");
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
