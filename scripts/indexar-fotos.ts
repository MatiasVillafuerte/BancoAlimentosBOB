/**
 * Calcula la huella visual de las fotografías subidas antes de la búsqueda por imagen.
 * Solo añade metadata.huellaVisual; no cambia ni borra archivos.
 * Uso: npx tsx scripts/indexar-fotos.ts            (revisa cuántas faltan)
 *      npx tsx scripts/indexar-fotos.ts --aplicar  (las indexa)
 */
import { GridFSBucket, MongoClient } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { huellaVisual } from "../src/lib/documentos/huella-visual";

async function main() {
  const aplicar = process.argv.includes("--aplicar");
  const local = resolve(import.meta.dirname, "../.env.local");
  const v = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
  const uri = process.env.MONGODB_URI || v.MONGODB_URI, base = process.env.MONGODB_DB || v.MONGODB_DB;
  if (!uri || base !== "bab_donaciones") throw new Error("Configura la conexión privada a bab_donaciones en .env.local.");
  const cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db(base), bucket = new GridFSBucket(bd);
    const filtro = { "metadata.tipo": "foto", "metadata.huellaVisual": { $exists: false } };
    const pendientes = await bd.collection("fs.files").find(filtro, { projection: { _id: 1, filename: 1 } }).toArray();
    console.log(`Fotografías sin huella visual: ${pendientes.length}`);
    if (!aplicar) { console.log("Para indexarlas: npx tsx scripts/indexar-fotos.ts --aplicar"); return; }
    let hechas = 0, fallidas = 0;
    for (const f of pendientes) {
      try {
        const partes: Buffer[] = [];
        for await (const c of bucket.openDownloadStream(f._id)) partes.push(c as Buffer);
        const huella = await huellaVisual(Buffer.concat(partes));
        await bd.collection("fs.files").updateOne({ _id: f._id, "metadata.huellaVisual": { $exists: false } }, { $set: { "metadata.huellaVisual": huella } });
        hechas++;
      } catch { fallidas++; console.warn(`No se pudo indexar ${f.filename || f._id}.`); }
    }
    console.log({ indexadas: hechas, fallidas });
  } finally { await cliente.close(); }
}
main().catch(e => { console.error(e instanceof Error && !e.name.startsWith("Mongo") ? e.message : "No se pudo completar la indexación. Revisa la conexión."); process.exitCode = 1; });
