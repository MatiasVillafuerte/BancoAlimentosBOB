/**
 * Generador mínimo de hojas .xlsx (Office Open XML) sin dependencias:
 * título, indicadores, encabezado con color, filas alternadas, formatos de número y fecha,
 * semáforo de estados, totales que respetan el filtro, filtros, fila fija y anchos de columna.
 * El archivo es un ZIP sin compresión con CRC-32 propio.
 */
export type Celda = string | number | Date | null | undefined;
export type TipoColumna = "texto" | "centro" | "entero" | "cantidad" | "decimal" | "fecha" | "fechahora";
export type Color = "rojo" | "ambar" | "verde" | "gris";
export interface Hoja {
  nombre: string;
  columnas: { titulo: string; ancho?: number; tipo?: TipoColumna }[];
  filas: Celda[][];
  titulo?: string; subtitulo?: string;
  indicadores?: { etiqueta: string; valor: string | number; decimales?: boolean }[];
  semaforo?: { columna: number; color: (valor: Celda) => Color | undefined };
  totales?: number[];
}

const TABLA_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = TABLA_CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const xml = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const letra = (i: number) => { let s = ""; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

function zip(archivos: { nombre: string; datos: Uint8Array }[]) {
  const enc = new TextEncoder(), partes: Uint8Array[] = [], central: Uint8Array[] = []; let offset = 0;
  for (const a of archivos) {
    const nombre = enc.encode(a.nombre), crc = crc32(a.datos), local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
    local.setUint32(14, crc, true); local.setUint32(18, a.datos.length, true); local.setUint32(22, a.datos.length, true); local.setUint16(26, nombre.length, true);
    partes.push(new Uint8Array(local.buffer), nombre, a.datos);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, a.datos.length, true); c.setUint32(24, a.datos.length, true); c.setUint16(28, nombre.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nombre);
    offset += 30 + nombre.length + a.datos.length;
  }
  const tamCentral = central.reduce((n, p) => n + p.length, 0), fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, offset, true);
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)], salida = new Uint8Array(todo.reduce((n, p) => n + p.length, 0));
  let pos = 0; for (const p of todo) { salida.set(p, pos); pos += p.length; }
  return salida;
}

// Posiciones de cellXfs en styles.xml (ver estilos abajo).
const TIPOS: TipoColumna[] = ["texto", "centro", "entero", "decimal", "fecha", "fechahora", "cantidad"];
const E = { encabezado: 1, titulo: 2, subtitulo: 3, indEtiqueta: 4, indValor: 5, cuerpo: 6, semaforo: 20, totalTexto: 24, totalEntero: 25, totalDecimal: 26, indDecimal: 27 };
const SEMAFORO: Record<Color, number> = { rojo: 0, ambar: 1, verde: 2, gris: 3 };
const serial = (d: Date) => (d.getTime() - 4 * 3600000) / 86400000 + 25569; // hora de Bolivia (UTC-4)
const sumar = (filas: Celda[][], c: number) => filas.reduce((n, f) => n + (typeof f[c] === "number" ? (f[c] as number) : 0), 0);

function hojaXml(h: Hoja, nombreHoja: string) {
  const ncol = h.columnas.length, ultimaCol = letra(ncol - 1), conTitulo = !!h.titulo, kpis = (h.indicadores || []).slice(0, ncol);
  const filaEnc = conTitulo ? (kpis.length ? 7 : 4) : 1, primera = filaEnc + 1, ultima = filaEnc + h.filas.length;
  const tipos = h.columnas.map(c => c.tipo || "texto");
  const filas: string[] = [], celdaTexto = (ref: string, v: string, e: number) => `<c r="${ref}" t="inlineStr" s="${e}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  const vacia = (ref: string, e: number) => `<c r="${ref}" s="${e}"/>`;
  const fila = (n: number, celdas: string, alto?: number) => filas.push(`<row r="${n}"${alto ? ` ht="${alto}" customHeight="1"` : ""}>${celdas}</row>`);
  if (conTitulo) {
    fila(1, celdaTexto("A1", h.titulo!, E.titulo) + h.columnas.slice(1).map((_, i) => vacia(`${letra(i + 1)}1`, E.titulo)).join(""), 26);
    fila(2, celdaTexto("A2", h.subtitulo || "", E.subtitulo) + h.columnas.slice(1).map((_, i) => vacia(`${letra(i + 1)}2`, E.subtitulo)).join(""), 18);
    if (kpis.length) {
      fila(4, kpis.map((k, i) => celdaTexto(`${letra(i)}4`, k.etiqueta, E.indEtiqueta)).join(""), 30);
      fila(5, kpis.map((k, i) => typeof k.valor === "number" ? `<c r="${letra(i)}5" s="${k.decimales ? E.indDecimal : E.indValor}"><v>${k.valor}</v></c>` : celdaTexto(`${letra(i)}5`, k.valor, E.indValor)).join(""), 26);
    }
  }
  fila(filaEnc, h.columnas.map((c, i) => celdaTexto(`${letra(i)}${filaEnc}`, c.titulo, E.encabezado)).join(""), 28);
  h.filas.forEach((f, r) => {
    const n = primera + r, zebra = r % 2;
    fila(n, h.columnas.map((_, c) => {
      const v = f[c], ref = `${letra(c)}${n}`, color = h.semaforo?.columna === c ? h.semaforo.color(v) : undefined;
      const e = color ? E.semaforo + SEMAFORO[color] : E.cuerpo + zebra * TIPOS.length + TIPOS.indexOf(tipos[c]);
      if (v === null || v === undefined || v === "") return vacia(ref, e);
      if (v instanceof Date) return `<c r="${ref}" s="${e}"><v>${serial(v)}</v></c>`;
      if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${e}"><v>${v}</v></c>`;
      return celdaTexto(ref, String(v), e);
    }).join(""));
  });
  const totales = h.totales && h.filas.length ? h.totales : [];
  if (totales.length) {
    const n = ultima + 1;
    fila(n, h.columnas.map((_, c) => {
      const ref = `${letra(c)}${n}`;
      if (totales.includes(c)) return `<c r="${ref}" s="${tipos[c] === "decimal" ? E.totalDecimal : E.totalEntero}"><f>SUBTOTAL(109,${letra(c)}${primera}:${letra(c)}${ultima})</f><v>${sumar(h.filas, c)}</v></c>`;
      return c === 0 ? celdaTexto(ref, "Totales (según el filtro)", E.totalTexto) : vacia(ref, E.totalTexto);
    }).join(""), 22);
  }
  const combinadas = conTitulo ? `<mergeCells count="2"><mergeCell ref="A1:${ultimaCol}1"/><mergeCell ref="A2:${ultimaCol}2"/></mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetPr><tabColor rgb="FFC02126"/><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${filaEnc}" topLeftCell="A${primera}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${h.columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho ?? 16}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${filas.join("")}</sheetData><autoFilter ref="A${filaEnc}:${ultimaCol}${ultima}"/>${combinadas}` +
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

const borde = '<border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border>';
const xf = (fmt: number, fuente: number, relleno: number, bordeId: number, alinear: string) =>
  `<xf numFmtId="${fmt}" fontId="${fuente}" fillId="${relleno}" borderId="${bordeId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${alinear}/></xf>`;
const izq = 'horizontal="left" vertical="center" wrapText="1"', cen = 'horizontal="center" vertical="center"', der = 'horizontal="right" vertical="center"';
function estilos() {
  const formatos = [0, 0, 3, 164, 165, 166, 0], alin = [izq, cen, der, der, cen, cen, der], cuerpo: string[] = [];
  for (const relleno of [0, 9]) TIPOS.forEach((_, i) => cuerpo.push(xf(formatos[i], 0, relleno, 1, alin[i])));
  const sem = [[6, 4], [7, 5], [8, 6], [9, 7]].map(([fuente, relleno]) => xf(0, fuente, relleno, 1, cen));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy hh:mm"/></numFmts>` +
    `<fonts count="10"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="16"/><color rgb="FFC02126"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="10"/><color rgb="FF374151"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF111827"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF9C0006"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF9C5700"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF006100"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF374151"/><name val="Calibri"/></font></fonts>` +
    `<fills count="10"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
    ["C02126", "F3F4F6", "FFC7CE", "FFEB9C", "C6EFCE", "E5E7EB", "FDECEA", "F9FAFB"].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`).join("").replace(/^/, "") + `</fills>` +
    `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>${borde}<border><left/><right/><top style="medium"><color rgb="FFC02126"/></top><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="28">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    xf(0, 1, 2, 1, 'horizontal="center" vertical="center" wrapText="1"') + xf(0, 2, 0, 0, 'horizontal="left" vertical="center"') + xf(0, 3, 0, 0, 'horizontal="left" vertical="center"') +
    xf(0, 4, 3, 1, 'horizontal="center" vertical="center" wrapText="1"') + xf(3, 5, 8, 1, cen) + cuerpo.join("") + sem.join("") +
    xf(0, 9, 3, 2, 'horizontal="left" vertical="center"') + xf(3, 9, 3, 2, der) + xf(164, 9, 3, 2, der) + xf(164, 5, 8, 1, cen) +
    `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

export function libroXlsx(hojas: Hoja[]) {
  const enc = new TextEncoder(), f = (nombre: string, s: string) => ({ nombre, datos: enc.encode(s) });
  const nombres = hojas.map(h => xml(h.nombre.replace(/[\\/?*[\]:]/g, " ").slice(0, 31)));
  const definidos = hojas.map((h, i) => {
    const enc = h.titulo ? ((h.indicadores || []).length ? 7 : 4) : 1, ultima = enc + h.filas.length;
    return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${nombres[i]}'!$A$${enc}:$${letra(h.columnas.length - 1)}$${ultima}</definedName>` +
      `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${nombres[i]}'!$${enc}:$${enc}</definedName>`;
  }).join("");
  return zip([
    f("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    f("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    f("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nombres.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${definidos}</definedNames></workbook>`),
    f("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    f("xl/styles.xml", estilos()),
    ...hojas.map((h, i) => f(`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h, nombres[i])))
  ]);
}
