import { MongoClient, type Document, type ObjectId } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// Uso: npx tsx scripts/auditar-bd.ts
// Solo lectura. Compara los datos de bab_donaciones con las reglas del documento de diseño
// (apartados 3 a 7) y muestra qué se cumple y qué no. No modifica nada.

const raiz = resolve(import.meta.dirname, "..");
const local = resolve(raiz, ".env.local");
const variables = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};

const COLECCIONES = ["donantes", "convenios", "donaciones", "lotes", "organizaciones", "entregas", "movimientos", "voluntarios"];
const SIGNO: Record<string, number> = { recepcion: 1, devolucionEntrada: 1, ajusteEntrada: 1, entrega: -1, merma: -1, devolucionSalida: -1, ajusteSalida: -1 };
const ESTADOS_DONACION = ["por_documentar", "recibida", "observada", "completada"];
const ESTADOS_ENTREGA = ["programada", "por_documentar", "entregada", "observada", "completada", "cancelada"];
const ESTADOS_LOTE = ["disponible", "agotado", "vencido", "descartado"];
const ZONAS = ["Z1", "Z2", "Z3", "Z4"];

type Fila = { regla: string; revisados: number; fallas: number; ejemplo: string };
const filas: Fila[] = [];
const clave = (id: unknown) => String(id);

// Registra una regla: cuántos documentos se revisaron y cuáles no la cumplen.
function regla(nombre: string, docs: Document[], falla: (d: Document) => boolean, etiqueta = (d: Document) => d.codigo || clave(d._id)) {
  const malos = docs.filter(falla);
  filas.push({ regla: nombre, revisados: docs.length, fallas: malos.length, ejemplo: malos.slice(0, 3).map(etiqueta).join(", ") });
}

async function main() {
  if (!variables.MONGODB_URI || variables.MONGODB_DB !== "bab_donaciones") throw new Error("Revisa MONGODB_URI y MONGODB_DB en .env.local.");
  const cliente = new MongoClient(variables.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await cliente.connect();
    const bd = cliente.db("bab_donaciones");

    // 1. Colecciones, cantidad de documentos, validador e índices.
    // Lotes, donaciones y entregas combinan $jsonSchema con reglas $expr dentro de $and.
    const info = await bd.listCollections().toArray();
    const resumen = [];
    for (const nombre of [...COLECCIONES, "fs.files", "fs.chunks"]) {
      const c = info.find(i => i.name === nombre) as Document | undefined;
      const indices = c ? await bd.collection(nombre).indexes() : [];
      resumen.push({ coleccion: nombre, existe: c ? "sí" : "NO", documentos: c ? await bd.collection(nombre).countDocuments() : 0,
        validador: !c?.options?.validator ? "-" : c.options.validator.$jsonSchema ? "sí" : "sí (con reglas extra)", indices: indices.length });
    }
    console.log("\nColecciones de bab_donaciones");
    console.table(resumen);

    const [donantes, convenios, donaciones, lotes, organizaciones, entregas, movimientos, voluntarios] =
      await Promise.all(COLECCIONES.map(n => bd.collection(n).find().toArray()));
    const archivos = await bd.collection("fs.files").find().toArray();
    const ids = (docs: Document[]) => new Set(docs.map(d => clave(d._id)));
    const idDonantes = ids(donantes), idDonaciones = ids(donaciones), idLotes = ids(lotes), idOrgs = ids(organizaciones), idEntregas = ids(entregas), idArchivos = ids(archivos), idMovs = ids(movimientos);
    const conveniosPorId = new Map(convenios.map(c => [clave(c._id), c]));
    const archivosPorId = new Map(archivos.map(a => [clave(a._id), a]));

    // 2. Reglas comunes.
    regla("Todos los documentos tienen modeloVersion 2", [donantes, convenios, donaciones, lotes, organizaciones, entregas, movimientos, voluntarios].flat(), d => d.modeloVersion !== 2);

    // 3.1 Donantes y 3.9 convenios.
    regla("Donante con tipo, nombre, fechaRegistro y activo", donantes, d => !["empresa", "mercado", "productor", "persona"].includes(d.tipo) || !d.nombre || !(d.fechaRegistro instanceof Date) || typeof d.activo !== "boolean", d => d.nombre);
    regla("Convenio con donante existente y versión ≥ 1", convenios, c => !idDonantes.has(clave(c.donanteId)) || !(c.version >= 1));
    const versiones = new Map<string, number>();
    for (const c of convenios) versiones.set(`${c.codigo}#${c.version}`, (versiones.get(`${c.codigo}#${c.version}`) || 0) + 1);
    regla("codigo + version de convenio es único", convenios, c => (versiones.get(`${c.codigo}#${c.version}`) || 0) > 1);
    regla("pdfId del convenio existe en GridFS (si está)", convenios.filter(c => c.pdfId), c => !idArchivos.has(clave(c.pdfId)));

    // 3.2 Donaciones.
    regla("Donación con estado válido", donaciones, d => !ESTADOS_DONACION.includes(d.estado));
    regla("donante.donanteId existe", donaciones, d => !idDonantes.has(clave(d.donante?.donanteId)));
    regla("Convenio de la donación es del mismo donante", donaciones.filter(d => d.convenioId), d => clave(conveniosPorId.get(clave(d.convenioId))?.donanteId) !== clave(d.donante?.donanteId));
    regla("Donación completada aprobada sobre su versión actual", donaciones.filter(d => d.estado === "completada"), d => d.revision?.versionRevisada !== d.versionDatos);
    regla("pesoTotalKg no negativo (si está)", donaciones.filter(d => d.pesoTotalKg !== undefined && d.pesoTotalKg !== null), d => d.pesoTotalKg < 0);

    // 3.3 Lotes y 3.6 movimientos: el saldo debe salir de los movimientos.
    const saldo = new Map<string, number>();
    for (const m of movimientos) saldo.set(clave(m.loteId), (saldo.get(clave(m.loteId)) || 0) + (SIGNO[m.tipo] ?? 0) * m.cantidad);
    regla("Lote con donación de origen existente", lotes, l => !idDonaciones.has(clave(l.donacionId)));
    regla("Lote con estado, zona y conservación válidos", lotes, l => !ESTADOS_LOTE.includes(l.estado) || !ZONAS.includes(l.zona) || !["ambiente", "refrigerado"].includes(l.conservacion));
    regla("0 ≤ reservado ≤ en bodega", lotes, l => l.cantidadReservada < 0 || l.cantidadReservada > l.cantidadEnBodega);
    regla("Alias cantidadDisponible igual a cantidadEnBodega", lotes.filter(l => l.cantidadDisponible !== undefined), l => l.cantidadDisponible !== l.cantidadEnBodega);
    regla("Saldo en bodega = suma de sus movimientos", lotes, l => Math.abs((saldo.get(clave(l._id)) || 0) - l.cantidadEnBodega) > 1e-9,
      l => `${l.codigo} (bodega ${l.cantidadEnBodega}, movimientos ${saldo.get(clave(l._id)) || 0})`);

    // Reservas: la suma de lo reservado por entregas programadas debe coincidir con el lote.
    const reservado = new Map<string, number>();
    for (const e of entregas.filter(e => e.estado === "programada")) for (const i of e.items || []) reservado.set(clave(i.loteId), (reservado.get(clave(i.loteId)) || 0) + (i.cantidadReservada || 0));
    regla("Reservado del lote = reservas de entregas programadas", lotes, l => Math.abs((reservado.get(clave(l._id)) || 0) - (l.cantidadReservada || 0)) > 1e-9,
      l => `${l.codigo} (lote ${l.cantidadReservada}, entregas ${reservado.get(clave(l._id)) || 0})`);

    regla("Movimiento con tipo válido y cantidad positiva", movimientos, m => !(m.tipo in SIGNO) || !(m.cantidad > 0), m => m.claveOperacion || clave(m._id));
    regla("Movimiento con lote existente", movimientos, m => !idLotes.has(clave(m.loteId)), m => m.claveOperacion || clave(m._id));
    regla("Salida por entrega con entregaId existente", movimientos.filter(m => m.tipo === "entrega"), m => !idEntregas.has(clave(m.entregaId)), m => m.claveOperacion || clave(m._id));
    regla("Devolución o ajuste con movimiento de origen", movimientos.filter(m => /^(devolucion|ajuste)/.test(m.tipo)), m => !idMovs.has(clave(m.origenId)), m => m.claveOperacion || clave(m._id));
    const claves = new Map<string, number>();
    for (const m of movimientos) claves.set(m.claveOperacion, (claves.get(m.claveOperacion) || 0) + 1);
    regla("claveOperacion única", movimientos, m => !m.claveOperacion || (claves.get(m.claveOperacion) || 0) > 1, m => m.claveOperacion || clave(m._id));

    // 3.4 Organizaciones y 3.5 entregas.
    regla("Organización con nombre, tipo y activa", organizaciones, o => !o.nombre || !o.tipo || typeof o.activa !== "boolean", o => o.nombre);
    regla("Entrega con estado válido", entregas, e => !ESTADOS_ENTREGA.includes(e.estado));
    regla("organizacion.organizacionId existe", entregas, e => !idOrgs.has(clave(e.organizacion?.organizacionId)));
    regla("Cada ítem de la entrega apunta a un lote existente", entregas, e => (e.items || []).some((i: Document) => !idLotes.has(clave(i.loteId))));
    regla("Entrega realizada con fecha y quién recibió", entregas.filter(e => ["entregada", "completada"].includes(e.estado)), e => !(e.fechaEntrega instanceof Date) || !e.recibidoPor);
    regla("Entrega completada aprobada sobre su versión actual", entregas.filter(e => e.estado === "completada"), e => e.revision?.versionRevisada !== e.versionDatos);

    // 3.8 Archivos: cada referencia existe y pertenece a la operación.
    const operaciones = [...donaciones.map(d => ({ d, entidad: "donaciones" })), ...entregas.map(d => ({ d, entidad: "entregas" }))];
    regla("Archivos de cada operación existen en fs.files y le pertenecen", operaciones.map(o => ({ ...o.d, _entidad: o.entidad })), d =>
      (d.archivos || []).some((id: ObjectId) => { const a = archivosPorId.get(clave(id)); return !a || a.metadata?.entidad !== d._entidad || clave(a.metadata?.entidadId) !== clave(d._id); }));
    const conImagen = (d: Document) => (d.archivos || []).some((id: ObjectId) => String(archivosPorId.get(clave(id))?.metadata?.mimeType || "").startsWith("image/"));
    regla("Operación completada tiene al menos una imagen", operaciones.filter(o => o.d.estado === "completada").map(o => o.d), d => !conImagen(d));

    // 3.7 Cuentas: nunca contraseñas en texto, correos únicos en minúsculas.
    const correos = new Map<string, number>();
    for (const v of voluntarios) correos.set(String(v.email), (correos.get(String(v.email)) || 0) + 1);
    regla("Correo único y en minúsculas", voluntarios, v => !v.email || v.email !== String(v.email).trim().toLowerCase() || (correos.get(String(v.email)) || 0) > 1, v => v.email);
    regla("Sin contraseñas en texto; hash Argon2id si existe", voluntarios, v => "password" in v || (v.passwordHash && !String(v.passwordHash).startsWith("$argon2id$")), v => v.email);
    regla("Rol válido y como máximo cinco sesiones", voluntarios, v => !["voluntario", "coordinador", "administrador"].includes(v.rol) || (v.sesiones || []).length > 5, v => v.email);

    // Prueba de aceptación de la semana 3 (perfil): un lote con su recepción y dos entregas,
    // saldo igual a sus movimientos y, desde una entrega, se llega al lote, la recepción y el convenio.
    const salidasPorLote = new Map<string, Set<string>>();
    for (const m of movimientos.filter(m => m.tipo === "entrega")) {
      const k = clave(m.loteId);
      if (!salidasPorLote.has(k)) salidasPorLote.set(k, new Set());
      salidasPorLote.get(k)!.add(clave(m.entregaId));
    }
    const candidatos = lotes.filter(l => (salidasPorLote.get(clave(l._id))?.size || 0) >= 2 && movimientos.some(m => m.tipo === "recepcion" && clave(m.loteId) === clave(l._id)));
    const donacionesPorId = new Map(donaciones.map(d => [clave(d._id), d]));
    console.log("\nPrueba de aceptación de la semana 3");
    if (!candidatos.length) console.log("NO hay todavía un lote con su recepción y dos entregas realizadas. Créalo desde la app: dos entregas del mismo lote.");
    for (const l of candidatos.slice(0, 3)) {
      const d = donacionesPorId.get(clave(l.donacionId));
      const conv = d?.convenioId ? conveniosPorId.get(clave(d.convenioId)) : null;
      const ents = [...salidasPorLote.get(clave(l._id))!].map(id => entregas.find(e => clave(e._id) === id)?.codigo || id);
      const cuadra = Math.abs((saldo.get(clave(l._id)) || 0) - l.cantidadEnBodega) < 1e-9;
      console.log(`cumple: lote ${l.codigo} (${l.producto}) ← recepción ${d?.codigo || "?"} ← ${conv ? `convenio ${conv.codigo} v${conv.version}` : "sin convenio (aporte ocasional)"}; entregas ${ents.join(" y ")}; saldo ${l.cantidadEnBodega} ${l.unidad} ${cuadra ? "= movimientos" : "DISTINTO de movimientos"}`);
    }

    console.log("\nReglas del documento de diseño");
    console.table(filas.map(f => ({ regla: f.regla, revisados: f.revisados, resultado: f.fallas ? `NO (${f.fallas})` : "cumple", ejemplo: f.ejemplo })));
    const fallas = filas.filter(f => f.fallas).length;
    console.log(fallas ? `\n${fallas} reglas con observaciones. Revisa la columna ejemplo.` : "\nTodas las reglas revisadas se cumplen.");
  } finally {
    await cliente.close();
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
