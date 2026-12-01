import { GridFSBucket, MongoClient, type Document } from "mongodb";
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/preparar-evaluacion.ts
// Solo lectura en Atlas. Prepara el objetivo 4 del perfil:
//   evaluacion/carpeta-compartida/  los mismos datos como los guardaría un banco sin sistema:
//                                   planillas CSV (se abren con Excel) y carpetas con fotos y PDF
//   evaluacion/respuestas.md        la clave de los casos simulados (solo la ve quien toma el tiempo)
// Los casos están en docs/15-evaluacion-objetivo-4.md.

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const salida = resolve(raiz, "evaluacion"), carpeta = resolve(salida, "carpeta-compartida");

const clave = (v: unknown) => String(v);
const fecha = (d: unknown) => d instanceof Date ? new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeZone: "America/La_Paz" }).format(d) : "";
const limpio = (t: string) => t.replace(/[^\p{L}\d._-]+/gu, "_");

// CSV con punto y coma: Excel en español lo abre en columnas sin configurar nada.
function csv(nombre: string, columnas: string[], filas: unknown[][]) {
  const celda = (v: unknown) => { const t = v === undefined || v === null ? "" : String(v); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  writeFileSync(resolve(carpeta, nombre), "﻿" + [columnas, ...filas].map(f => f.map(celda).join(";")).join("\r\n"));
}

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");
    const [donantes, convenios, donaciones, lotes, organizaciones, entregas, movimientos, voluntarios, archivos] = await Promise.all(
      ["donantes", "convenios", "donaciones", "lotes", "organizaciones", "entregas", "movimientos", "voluntarios", "fs.files"].map(c => bd.collection(c).find().toArray()));
    const porId = (docs: Document[]) => new Map(docs.map(d => [clave(d._id), d]));
    const mDonantes = porId(donantes), mConvenios = porId(convenios), mDonaciones = porId(donaciones), mLotes = porId(lotes), mEntregas = porId(entregas), mPersonas = porId(voluntarios);
    const persona = (id: unknown) => mPersonas.get(clave(id))?.nombre || "";

    mkdirSync(carpeta, { recursive: true });

    // 1. Planillas, una por registro, como un banco que lleva todo en Excel.
    csv("01_donantes.csv", ["Nombre", "Tipo", "NIT", "Contacto", "Teléfono", "Activo"],
      donantes.map(d => [d.nombre, d.tipo, d.nit, d.contacto?.nombre, d.contacto?.telefono, d.activo ? "sí" : "no"]));
    csv("02_convenios.csv", ["Código", "Versión", "Donante", "Desde", "Hasta", "Condiciones", "Archivo PDF"],
      convenios.map(c => [c.codigo, c.version, mDonantes.get(clave(c.donanteId))?.nombre, fecha(c.desde), fecha(c.hasta), c.condiciones, c.pdfId ? `Convenios/${limpio(`${c.codigo}_v${c.version}`)}.pdf` : ""]));
    csv("03_recepciones.csv", ["Código", "Fecha", "Donante", "Convenio", "Estado", "Registró", "Observaciones"],
      donaciones.map(d => { const c = mConvenios.get(clave(d.convenioId)); return [d.codigo, fecha(d.fechaRecepcion), d.donante?.nombre, c ? `${c.codigo} v${c.version}` : "", d.estado, persona(d.registradaPor), d.observaciones]; }));
    csv("04_lotes.csv", ["Lote", "Recepción", "Producto", "Categoría", "Unidad", "Recibido", "En bodega", "Reservado", "Zona", "Vence", "Estado"],
      lotes.map(l => [l.codigo, mDonaciones.get(clave(l.donacionId))?.codigo, l.producto, l.categoria, l.unidad, l.cantidad, l.cantidadEnBodega, l.cantidadReservada, l.zona, fecha(l.fechaVencimiento), l.estado]));
    csv("05_entregas.csv", ["Código", "Organización", "Fecha programada", "Fecha de entrega", "Lugar", "Recibió", "Atenciones", "Estado"],
      entregas.map(e => [e.codigo, e.organizacion?.nombre, fecha(e.fechaProgramada), fecha(e.fechaEntrega), e.lugar, e.recibidoPor, e.beneficiariosAtendidos, e.estado]));
    csv("06_lineas_de_entrega.csv", ["Entrega", "Lote", "Unidad", "Programado", "Entregado"],
      entregas.flatMap(e => (e.items || []).map((i: Document) => [e.codigo, mLotes.get(clave(i.loteId))?.codigo, i.unidad, i.cantidadProgramada, i.cantidadEntregada])));
    csv("07_movimientos.csv", ["Fecha", "Lote", "Tipo", "Cantidad", "Unidad", "Entrega", "Motivo", "Responsable"],
      movimientos.map(m => [fecha(m.fecha), mLotes.get(clave(m.loteId))?.codigo, m.tipo, m.cantidad, m.unidad, mEntregas.get(clave(m.entregaId))?.codigo, m.motivo, persona(m.responsableId)]));
    csv("08_organizaciones.csv", ["Nombre", "Tipo", "Zona", "Responsable", "Teléfono", "Activa"],
      organizaciones.map(o => [o.nombre, o.tipo, o.zona, o.responsable?.nombre, o.responsable?.telefono, o.activa ? "sí" : "no"]));

    // 2. Fotos y PDF en carpetas por operación, con los nombres de archivo originales.
    const bucket = new GridFSBucket(bd);
    let copiados = 0;
    for (const a of archivos) {
      const ent = a.metadata?.entidad, id = clave(a.metadata?.entidadId);
      if (a.metadata?.estado && a.metadata.estado !== "vinculado") continue;
      const dueño = ent === "donaciones" ? mDonaciones.get(id) : ent === "entregas" ? mEntregas.get(id) : ent === "convenios" ? mConvenios.get(id) : null;
      if (!dueño) continue;
      const sub = ent === "donaciones" ? `Recepciones/${dueño.codigo}` : ent === "entregas" ? `Entregas/${dueño.codigo}` : "Convenios";
      const nombre = ent === "convenios" ? `${limpio(`${dueño.codigo}_v${dueño.version}`)}.pdf` : limpio(a.filename || clave(a._id));
      mkdirSync(resolve(carpeta, sub), { recursive: true });
      await pipeline(bucket.openDownloadStream(a._id), createWriteStream(resolve(carpeta, sub, nombre)));
      copiados++;
    }

    // 3. Clave de respuestas de los casos, calculada con los datos actuales.
    const r: string[] = ["# Clave de respuestas · casos simulados", "", `Calculada el ${fecha(new Date())} desde Atlas. Solo la ve quien toma el tiempo.`, ""];
    const entrega = entregas.find(e => e.codigo === "ENT-2026-0024") || entregas.find(e => e.fechaEntrega instanceof Date);
    if (entrega) {
      r.push(`## Caso 1 · Origen de la entrega ${entrega.codigo}`);
      for (const i of entrega.items || []) {
        const l = mLotes.get(clave(i.loteId)), d = l && mDonaciones.get(clave(l.donacionId)), c = d && mConvenios.get(clave(d.convenioId));
        r.push(`- ${l?.producto} (lote ${l?.codigo}) ← recepción ${d?.codigo} del ${fecha(d?.fechaRecepcion)} ← donante ${d?.donante?.nombre} ← ${c ? `convenio ${c.codigo} versión ${c.version}` : "sin convenio"}`);
      }
      r.push("");
      const acta = archivos.find(a => a.metadata?.entidad === "entregas" && clave(a.metadata?.entidadId) === clave(entrega._id) && /pdf/.test(a.metadata?.mimeType || ""));
      r.push(`## Caso 4 · Acta firmada de ${entrega.codigo}`, `- Archivo: ${acta?.filename || "no tiene acta en PDF"}`, "");
    }
    const yogur = lotes.find(l => /yogur/i.test(l.producto)) || lotes.find(l => l.cantidadEnBodega > 0);
    if (yogur) r.push(`## Caso 2 · Saldo libre del lote ${yogur.codigo} (${yogur.producto})`,
      `- En bodega ${yogur.cantidadEnBodega} − reservado ${yogur.cantidadReservada || 0} = **${yogur.cantidadEnBodega - (yogur.cantidadReservada || 0)} ${yogur.unidad}** libres`, "");
    const hoy = new Date(), en30 = new Date(hoy.getTime() + 30 * 86400000);
    r.push("## Caso 3 · Lotes que vencen en los próximos 30 días",
      ...lotes.filter(l => l.fechaVencimiento >= hoy && l.fechaVencimiento <= en30 && l.cantidadEnBodega > 0 && !["vencido", "descartado"].includes(l.estado))
        .sort((a, b) => a.fechaVencimiento - b.fechaVencimiento).map(l => `- ${l.codigo} ${l.producto}: vence ${fecha(l.fechaVencimiento)}, zona ${l.zona}, ${l.cantidadEnBodega} ${l.unidad}`), "");
    const leche = lotes.filter(l => /leche/i.test(l.producto)).map(l => clave(l._id));
    const neto = movimientos.filter(m => leche.includes(clave(m.loteId))).reduce((s, m) => s + (m.tipo === "entrega" ? m.cantidad : m.tipo === "devolucionEntrada" ? -m.cantidad : 0), 0);
    r.push("## Caso 5 · Leche entregada en total (neto de devoluciones)", `- **${neto} cajas**`, "");
    r.push("## Caso 6 · Donaciones por documentar y quién las registró",
      ...donaciones.filter(d => d.estado === "por_documentar").map(d => `- ${d.codigo} · ${d.donante?.nombre} · registró ${persona(d.registradaPor) || "autor no confirmado"}`), "");
    writeFileSync(resolve(salida, "respuestas.md"), r.join("\n"));

    console.log(`Carpeta compartida lista: 8 planillas y ${copiados} archivos en evaluacion/carpeta-compartida`);
    console.log("Clave de respuestas: evaluacion/respuestas.md (no se la muestres a quien resuelve los casos)");
  } finally {
    await cliente.close();
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
