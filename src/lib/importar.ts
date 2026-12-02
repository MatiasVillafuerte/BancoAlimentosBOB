import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { libroXlsx } from "./xlsx";

// Importación desde Excel (.xlsx) o CSV para donantes y organizaciones.
// Este archivo solo lee y transforma tablas; no toca la base de datos.

export const MAX_ARCHIVO = 1_000_000; // 1 MB
export const MAX_FILAS = 200;
export type TipoImportable = "donantes" | "organizaciones";
export type Fila = Record<string, string>;

// ---------- Leer un .xlsx ----------
// Un .xlsx es un ZIP. Buscamos la lista central de archivos, abrimos los que hacen falta
// y sacamos el texto de las celdas de la primera hoja.
function archivosZip(b: Buffer) {
  let fin = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (b.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("El archivo no es un Excel válido.");
  const total = b.readUInt16LE(fin + 10);
  let pos = b.readUInt32LE(fin + 16);
  const archivos = new Map<string, Buffer>();
  for (let n = 0; n < total; n++) {
    if (b.readUInt32LE(pos) !== 0x02014b50) throw new Error("El archivo no es un Excel válido.");
    const metodo = b.readUInt16LE(pos + 10), tamComp = b.readUInt32LE(pos + 20);
    const largoNombre = b.readUInt16LE(pos + 28), largoExtra = b.readUInt16LE(pos + 30), largoCom = b.readUInt16LE(pos + 32);
    const local = b.readUInt32LE(pos + 42), nombre = b.toString("utf8", pos + 46, pos + 46 + largoNombre);
    pos += 46 + largoNombre + largoExtra + largoCom;
    if (!/^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(nombre)) continue;
    const inicio = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    const datos = b.subarray(inicio, inicio + tamComp);
    // maxOutputLength evita que un archivo "bomba" ocupe toda la memoria.
    archivos.set(nombre, metodo === 0 ? datos : inflateRawSync(datos, { maxOutputLength: 20_000_000 }));
  }
  return archivos;
}
const sinXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
const textosDe = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => sinXml(m[1])).join("");
function columnaDe(ref: string) {
  let n = 0;
  for (const c of ref.replace(/[0-9]/g, "")) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}
function leerXlsx(b: Buffer): string[][] {
  const archivos = archivosZip(b);
  const hojas = [...archivos.keys()].filter(k => k.startsWith("xl/worksheets/")).sort();
  if (!hojas.length) throw new Error("El Excel no tiene hojas.");
  const compartidos = [...(archivos.get("xl/sharedStrings.xml")?.toString("utf8") || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => textosDe(m[1]));
  const filas: string[][] = [];
  for (const f of archivos.get(hojas[0])!.toString("utf8").matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const fila: string[] = [];
    for (const c of f[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /r="([A-Z]+)\d+"/.exec(c[1]), tipo = /t="(\w+)"/.exec(c[1])?.[1], cuerpo = c[2] || "";
      if (!ref) continue;
      let valor = "";
      if (tipo === "s") valor = compartidos[Number(/<v>(\d+)<\/v>/.exec(cuerpo)?.[1])] ?? "";
      else if (tipo === "inlineStr") valor = textosDe(cuerpo);
      else valor = sinXml(/<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1] ?? "");
      fila[columnaDe(ref[1])] = valor.trim();
    }
    filas.push(Array.from(fila, v => v ?? ""));
    if (filas.length > MAX_FILAS + 50) throw new Error(`El archivo tiene demasiadas filas. El máximo es ${MAX_FILAS}.`);
  }
  return filas;
}

// ---------- Leer un CSV ----------
// El Excel en español guarda los CSV con punto y coma, así que se detecta el separador.
function leerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primera = t.split(/\r?\n/)[0] || "";
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [], campo = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo.trim()); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo.trim()); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo.trim()); filas.push(fila); }
  return filas;
}

// ---------- Columnas ----------
const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const COLUMNAS: Record<TipoImportable, { campo: string; titulo: string; ejemplo: string; alias: string[] }[]> = {
  donantes: [
    { campo: "tipo", titulo: "Tipo", ejemplo: "empresa", alias: [] },
    { campo: "nombre", titulo: "Nombre", ejemplo: "Supermercado El Ejemplo", alias: ["razonsocial", "donante"] },
    { campo: "nit", titulo: "NIT", ejemplo: "1023456789", alias: ["ci", "cinit"] },
    { campo: "direccion", titulo: "Dirección", ejemplo: "Av. Ejemplo 123, Cochabamba", alias: [] },
    { campo: "contactoNombre", titulo: "Contacto", ejemplo: "Ana Pérez", alias: ["nombrecontacto", "contactonombre"] },
    { campo: "contactoTelefono", titulo: "Teléfono", ejemplo: "70000000", alias: ["celular", "telefonocontacto"] },
    { campo: "contactoEmail", titulo: "Correo", ejemplo: "contacto@ejemplo.com", alias: ["email", "correoelectronico"] }
  ],
  organizaciones: [
    { campo: "nombre", titulo: "Nombre", ejemplo: "Hogar de Niños Ejemplo", alias: ["organizacion"] },
    { campo: "tipo", titulo: "Tipo", ejemplo: "Hogar de niños", alias: [] },
    { campo: "direccion", titulo: "Dirección", ejemplo: "Calle Ejemplo 45", alias: [] },
    { campo: "zona", titulo: "Zona", ejemplo: "Zona Sud", alias: ["barrio"] },
    { campo: "responsableNombre", titulo: "Responsable", ejemplo: "María López", alias: ["nombreresponsable", "encargado"] },
    { campo: "responsableTelefono", titulo: "Teléfono responsable", ejemplo: "71111111", alias: ["telefono", "celular"] },
    { campo: "ninos", titulo: "Niños", ejemplo: "40", alias: ["ninos", "cantidadninos"] },
    { campo: "adultosMayores", titulo: "Adultos mayores", ejemplo: "10", alias: ["adultosmayores", "ancianos"] },
    { campo: "total", titulo: "Población total", ejemplo: "55", alias: ["total", "poblacion", "personas"] }
  ]
};
export const TITULOS: Record<TipoImportable, string[]> = {
  donantes: COLUMNAS.donantes.map(c => c.titulo), organizaciones: COLUMNAS.organizaciones.map(c => c.titulo)
};

/** Plantilla .xlsx con los títulos de columna y una fila de ejemplo. */
export function plantilla(tipo: TipoImportable) {
  const cols = COLUMNAS[tipo];
  return libroXlsx([{ nombre: tipo === "donantes" ? "Donantes" : "Organizaciones",
    columnas: cols.map(c => ({ titulo: c.titulo, ancho: 24 })), filas: [cols.map(c => c.ejemplo)] }]);
}

/** Lee el archivo y devuelve las filas con el nombre de campo de cada columna. */
export function leerArchivo(nombre: string, bytes: Buffer, tipo: TipoImportable): { numero: number; datos: Fila }[] {
  if (bytes.length > MAX_ARCHIVO) throw new Error("El archivo supera 1 MB.");
  const esXlsx = /\.xlsx$/i.test(nombre), esCsv = /\.csv$/i.test(nombre);
  if (!esXlsx && !esCsv) throw new Error("Usa un archivo .xlsx o .csv.");
  const tabla = esXlsx ? leerXlsx(bytes) : leerCsv(bytes.toString("utf8"));
  const encabezado = tabla.findIndex(f => f.some(c => c));
  if (encabezado < 0) throw new Error("El archivo está vacío.");
  const columnas = COLUMNAS[tipo];
  const indice = new Map<number, string>();
  tabla[encabezado].forEach((titulo, i) => {
    const n = normal(titulo || "");
    const col = columnas.find(c => normal(c.titulo) === n || c.alias.includes(n));
    if (col && ![...indice.values()].includes(col.campo)) indice.set(i, col.campo);
  });
  const faltan = columnas.filter(c => !c.campo.startsWith("contacto") && c.campo !== "nit" && ![...indice.values()].includes(c.campo));
  if (faltan.length) throw new Error(`Faltan columnas: ${faltan.map(c => c.titulo).join(", ")}. Descarga la plantilla para ver los títulos.`);
  const filas: { numero: number; datos: Fila }[] = [];
  for (let r = encabezado + 1; r < tabla.length; r++) {
    const datos: Fila = {};
    for (const [i, campo] of indice) datos[campo] = (tabla[r][i] || "").trim();
    if (Object.values(datos).every(v => !v)) continue; // fila vacía
    filas.push({ numero: r + 1, datos });
  }
  if (!filas.length) throw new Error("No hay filas con datos debajo de los títulos.");
  if (filas.length > MAX_FILAS) throw new Error(`El archivo tiene ${filas.length} filas. El máximo por importación es ${MAX_FILAS}.`);
  return filas;
}

// ---------- De fila a datos del sistema ----------
const TIPOS_DONANTE = ["persona", "empresa", "mercado", "productor"];
const numero = (v: string) => v === "" ? 0 : Number(v.replace(",", "."));

/** Convierte una fila al formato que espera el sistema. Si algo está mal, lanza un Error con el motivo. */
export function aDatos(tipo: TipoImportable, f: Fila) {
  if (tipo === "donantes") {
    const t = normal(f.tipo || "");
    if (!TIPOS_DONANTE.includes(t)) throw new Error("El tipo debe ser persona, empresa, mercado o productor.");
    const contacto: Record<string, string> = {};
    if (f.contactoNombre) contacto.nombre = f.contactoNombre;
    if (f.contactoTelefono) contacto.telefono = f.contactoTelefono;
    if (f.contactoEmail) contacto.email = f.contactoEmail;
    return { tipo: t, nombre: f.nombre, nit: f.nit || undefined, direccion: f.direccion || undefined, contacto, activo: true };
  }
  const poblacion = { ninos: numero(f.ninos), adultosMayores: numero(f.adultosMayores), total: numero(f.total) };
  for (const v of Object.values(poblacion)) if (!Number.isInteger(v) || v < 0) throw new Error("Niños, adultos mayores y total deben ser números enteros.");
  return { nombre: f.nombre, tipo: f.tipo, direccion: f.direccion, zona: f.zona,
    responsable: { nombre: f.responsableNombre, telefono: f.responsableTelefono }, poblacion, activa: true };
}

/** Identificador de operación repetible: el mismo archivo y fila dan siempre el mismo, así que volver a subirlo no duplica. */
export function claveFila(archivo: Buffer, numeroFila: number) {
  const h = createHash("sha256").update(archivo).update(String(numeroFila)).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export const nombreNormal = normal;
