import { MongoClient, type IndexSpecification } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/crear-indices.ts
// Crea los índices que faltaban según la medición con explain(). No borra ni modifica documentos.
// Si un índice ya existe con la misma definición, MongoDB no hace nada (se puede ejecutar varias veces).

const local = resolve(import.meta.dirname, "..", ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const uri = variables.MONGODB_URI;

const indices: { coleccion: string; clave: IndexSpecification; nombre: string; motivo: string; unico?: boolean }[] = [
  { coleccion: "movimientos", clave: { origenId: 1 }, nombre: "bab_v3_movimientos_origen",
    motivo: "Trazabilidad paso 5: correcciones y devoluciones de una salida." },
  { coleccion: "lotes", clave: { fechaVencimiento: 1, codigo: 1 }, nombre: "bab_v3_lotes_vencimiento",
    motivo: "Panel y FEFO: lotes por vencer, ordenados por fecha y código." },
  { coleccion: "donaciones", clave: { fechaRecepcion: 1 }, nombre: "bab_v3_donaciones_fecha",
    motivo: "Panel e informes: recepciones por período." },
  { coleccion: "entregas", clave: { fechaEntrega: 1 }, nombre: "bab_v3_entregas_fecha",
    motivo: "Panel e informes: entregas realizadas por período." },
  { coleccion: "recorridos", clave: { entregaId: 1 }, nombre: "bab_v3_recorridos_entrega", unico: true,
    motivo: "Recorrido GPS: un único viaje por entrega." }
];

async function main() {
  if (!uri || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");
    for (const i of indices) {
      const nombre = await bd.collection(i.coleccion).createIndex(i.clave, { name: i.nombre, ...(i.unico ? { unique: true } : {}) });
      console.log(`✓ ${i.coleccion}.${nombre}  ${JSON.stringify(i.clave)}  — ${i.motivo}`);
    }
    console.log("\nÍndices creados. Vuelve a medir con: npx tsx scripts/medir-consultas.ts");
  } finally { await cliente.close(); }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "No se pudieron crear los índices.");
  process.exitCode = 1;
});
