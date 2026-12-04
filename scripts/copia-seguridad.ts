import { BSON, MongoClient } from "mongodb";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/copia-seguridad.ts
// Solo lectura sobre la base. Copia cada colección de bab_donaciones a .runtime/copias/<fecha>/<colección>.jsonl
// (un documento por línea, en Extended JSON canónico, así se conservan ObjectId, fechas y decimales tal cual)
// y después hace la prueba de lectura: vuelve a abrir cada archivo, lo interpreta documento por documento
// y comprueba que la cantidad y la huella SHA-256 coinciden con lo que se leyó de la base.
// La carpeta .runtime/ está en .gitignore: la copia nunca se sube a GitHub.

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const { EJSON } = BSON;

const linea = (doc: BSON.Document) => EJSON.stringify(doc, { relaxed: false });
const sello = () => new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000, readPreference: "secondaryPreferred" });
  const carpeta = resolve(raiz, ".runtime", "copias", sello());
  mkdirSync(carpeta, { recursive: true });
  const resumen: { coleccion: string; documentos: number; bytes: number; sha256: string; lecturaOk: boolean }[] = [];
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");
    const colecciones = (await bd.listCollections({}, { nameOnly: true }).toArray())
      .map(c => c.name).filter(n => !n.startsWith("system.")).sort();
    for (const nombre of colecciones) {
      // Orden estable por _id para que la huella no dependa del orden físico en el servidor.
      const docs = await bd.collection(nombre).find({}).sort({ _id: 1 }).toArray();
      const texto = docs.map(linea).join("\n") + (docs.length ? "\n" : "");
      const sha256 = createHash("sha256").update(texto).digest("hex");
      const archivo = resolve(carpeta, `${nombre}.jsonl`);
      writeFileSync(archivo, texto, "utf8");

      // Prueba de lectura: el archivo se vuelve a leer y cada línea debe ser un documento válido.
      const leidas = readFileSync(archivo, "utf8").split("\n").filter(Boolean).map(l => EJSON.parse(l, { relaxed: false }) as BSON.Document);
      const rehecho = leidas.map(linea).join("\n") + (leidas.length ? "\n" : "");
      const lecturaOk = leidas.length === docs.length && createHash("sha256").update(rehecho).digest("hex") === sha256;
      resumen.push({ coleccion: nombre, documentos: docs.length, bytes: statSync(archivo).size, sha256, lecturaOk });
    }
  } finally {
    await cliente.close();
  }
  writeFileSync(resolve(carpeta, "manifiesto.json"), JSON.stringify({ base: "bab_donaciones", creada: new Date().toISOString(), colecciones: resumen }, null, 2));
  console.table(resumen.map(r => ({ colección: r.coleccion, documentos: r.documentos, kB: Math.round(r.bytes / 102.4) / 10, huella: r.sha256.slice(0, 12), lectura: r.lecturaOk ? "ok" : "FALLA" })));
  const fallas = resumen.filter(r => !r.lecturaOk).length;
  console.log(`Copia en ${carpeta}`);
  console.log(fallas ? `${fallas} colección(es) no pasaron la prueba de lectura.` : `Prueba de lectura superada en las ${resumen.length} colecciones.`);
  if (fallas) process.exitCode = 1;
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
