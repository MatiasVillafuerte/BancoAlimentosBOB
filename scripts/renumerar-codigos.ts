import { MongoClient } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/renumerar-codigos.ts
// Da un código correlativo (DON-2026-0032, ENT-2026-0025, L-0022) a los registros que se crearon
// con el código largo anterior, basado en el ObjectId. Solo cambia el campo codigo: las relaciones
// entre colecciones usan _id, así que no se rompe ninguna. Se puede ejecutar varias veces.

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};

const REGLAS = [
  { coleccion: "donaciones", prefijo: (c: string) => c.slice(0, 9) },  // DON-2026-
  { coleccion: "entregas", prefijo: (c: string) => c.slice(0, 9) },    // ENT-2026-
  { coleccion: "lotes", prefijo: () => "L-" },
];

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");
    let cambios = 0;
    for (const r of REGLAS) {
      const col = bd.collection(r.coleccion);
      const largos = await col.find({ codigo: { $regex: "^[A-Z]+-(\\d{4}-)?[0-9A-F]{24}$" } }).sort({ _id: 1 }).toArray();
      for (const doc of largos) {
        const prefijo = r.prefijo(doc.codigo);
        const ultimo = await col.find({ codigo: { $regex: `^${prefijo}\\d{4}$` } }).sort({ codigo: -1 }).limit(1).next();
        const nuevo = prefijo + String((ultimo ? Number(String(ultimo.codigo).slice(prefijo.length)) : 0) + 1).padStart(4, "0");
        await col.updateOne({ _id: doc._id, codigo: doc.codigo }, { $set: { codigo: nuevo } });
        console.log(`${r.coleccion}: ${doc.codigo} → ${nuevo}`);
        cambios++;
      }
    }
    console.log(cambios ? `\n${cambios} códigos renumerados.` : "Todos los códigos ya son correlativos.");
  } finally {
    await cliente.close();
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
