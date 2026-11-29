import { MongoClient, type Document } from "mongodb";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/medir-consultas.ts [CODIGO_ENTREGA]
// Solo lectura. Mide con explain("executionStats") las consultas de trazabilidad y del panel.

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const uri = variables.MONGODB_URI;
const codigoEntrega = process.argv[2] || "ENT-2026-0024";

type Fila = { consulta: string; coleccion: string; etapa: string; indice: string; examinados: number; claves: number; devueltos: number; ms: number };

// Recorre el plan ganador y devuelve la etapa de acceso (IXSCAN, COLLSCAN, IDHACK…) y el índice.
function acceso(plan: Document): { etapa: string; indice: string } {
  let nodo: Document | undefined = plan;
  while (nodo) {
    if (["IXSCAN", "COLLSCAN", "IDHACK", "EXPRESS_IXSCAN", "EXPRESS_IDHACK", "CLUSTERED_IXSCAN"].includes(nodo.stage)) return { etapa: nodo.stage, indice: nodo.indexName || "-" };
    nodo = nodo.inputStage || nodo.inputStages?.[0] || nodo.queryPlan;
  }
  return { etapa: plan?.stage || "?", indice: plan?.indexName || "-" };
}

async function medir(bd: ReturnType<MongoClient["db"]>, consulta: string, coleccion: string, filtro: Document, extra: { sort?: Document; limit?: number } = {}): Promise<Fila> {
  let cursor = bd.collection(coleccion).find(filtro);
  if (extra.sort) cursor = cursor.sort(extra.sort);
  if (extra.limit) cursor = cursor.limit(extra.limit);
  const r = await cursor.explain("executionStats") as Document;
  const plan = r.queryPlanner?.winningPlan?.queryPlan || r.queryPlanner?.winningPlan;
  const { etapa, indice } = acceso(plan);
  const s = r.executionStats || {};
  return { consulta, coleccion, etapa, indice, examinados: s.totalDocsExamined ?? 0, claves: s.totalKeysExamined ?? 0, devueltos: s.nReturned ?? 0, ms: s.executionTimeMillis ?? 0 };
}

async function main() {
  if (!uri || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");
    const ahora = new Date(), en30 = new Date(ahora.getTime() + 30 * 86400000);

    const entrega = await bd.collection("entregas").findOne({ codigo: codigoEntrega });
    if (!entrega) throw new Error("No existe la entrega " + codigoEntrega);
    const loteIds = (entrega.items || []).map((i: Document) => i.loteId);
    const lotes = await bd.collection("lotes").find({ _id: { $in: loteIds } }).toArray();
    const donacionIds = lotes.map(l => l.donacionId);
    const salidas = await bd.collection("movimientos").find({ entregaId: entrega._id, tipo: "entrega" }).toArray();

    const filas: Fila[] = [
      await medir(bd, "1. Entrega por código", "entregas", { codigo: codigoEntrega }),
      await medir(bd, "2. Lotes de la entrega", "lotes", { _id: { $in: loteIds } }),
      await medir(bd, "3. Donaciones de origen", "donaciones", { _id: { $in: donacionIds } }),
      await medir(bd, "4. Salidas de la entrega", "movimientos", { entregaId: entrega._id, tipo: "entrega" }),
      await medir(bd, "5. Correcciones de las salidas", "movimientos", { origenId: { $in: salidas.map(m => m._id) } }),
      await medir(bd, "Panel: lotes por vencer", "lotes", { estado: { $nin: ["descartado", "vencido"] }, cantidadEnBodega: { $gt: 0 }, fechaVencimiento: { $gte: ahora, $lte: en30 } }, { sort: { fechaVencimiento: 1, codigo: 1 }, limit: 5 }),
      await medir(bd, "Panel: donaciones por estado", "donaciones", { estado: "por_documentar" }),
      await medir(bd, "Panel: donaciones por fecha", "donaciones", { fechaRecepcion: { $gte: new Date(ahora.getTime() - 183 * 86400000) } }),
      await medir(bd, "Historial de un lote", "movimientos", { loteId: loteIds[0] }, { sort: { fecha: -1 } })
    ];

    // Tiempo total de la trazabilidad completa, como la hace la aplicación (5 consultas seguidas), promedio de 10 repeticiones.
    const tiempos: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t0 = performance.now();
      const e = await bd.collection("entregas").findOne({ codigo: codigoEntrega });
      const ls = await bd.collection("lotes").find({ _id: { $in: (e?.items || []).map((x: Document) => x.loteId) } }).toArray();
      await bd.collection("donaciones").find({ _id: { $in: ls.map(l => l.donacionId) } }).toArray();
      const ms = await bd.collection("movimientos").find({ entregaId: e?._id, tipo: "entrega" }).toArray();
      await bd.collection("movimientos").find({ origenId: { $in: ms.map(m => m._id) } }).toArray();
      tiempos.push(performance.now() - t0);
    }
    tiempos.sort((a, b) => a - b);
    const promedio = tiempos.reduce((s, x) => s + x, 0) / tiempos.length;

    const totales = Object.fromEntries(await Promise.all(["donaciones", "lotes", "entregas", "movimientos", "fs.files", "fs.chunks"]
      .map(async c => [c, await bd.collection(c).estimatedDocumentCount()])));

    console.log(`\nMedición de consultas · ${new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" })} · entrega ${codigoEntrega}\n`);
    console.table(filas.map(f => ({ Consulta: f.consulta, Colección: f.coleccion, Acceso: f.etapa, Índice: f.indice,
      "Docs examinados": f.examinados, "Claves": f.claves, Devueltos: f.devueltos, "ms servidor": f.ms })));
    console.log(`Trazabilidad completa (ida y vuelta desde esta PC, 10 repeticiones): promedio ${promedio.toFixed(1)} ms · mínimo ${tiempos[0].toFixed(1)} ms · máximo ${tiempos[9].toFixed(1)} ms`);
    console.log("Documentos por colección:", totales);
    const sinIndice = filas.filter(f => f.etapa === "COLLSCAN");
    if (sinIndice.length) console.log("\nConsultas que recorren toda la colección (COLLSCAN):\n- " + sinIndice.map(f => `${f.consulta} (${f.coleccion})`).join("\n- "));

    mkdirSync(resolve(raiz, ".runtime"), { recursive: true });
    writeFileSync(resolve(raiz, ".runtime", "medicion-consultas.json"), JSON.stringify({ fecha: new Date().toISOString(), entrega: codigoEntrega, filas, trazabilidadMs: { promedio, minimo: tiempos[0], maximo: tiempos[9] }, totales }, null, 2));
    console.log("\nResultado guardado en .runtime/medicion-consultas.json");
  } finally { await cliente.close(); }
}

main().catch(error => { console.error(error instanceof Error ? error.message : "No se pudo medir."); process.exitCode = 1; });
