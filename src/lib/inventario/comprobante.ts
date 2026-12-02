import "server-only";
import { ObjectId } from "mongodb";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { UsuarioPublico } from "../auth/types";
import { obtenerBase } from "../db";
import { obtenerFicha } from "../operaciones/consultas";
import { alcanceOperaciones } from "../operaciones/modelo";
import { ServicioRecorridos } from "../recorridos/servicio";
import { ErrorRegistro } from "../registros/modelo";
import { crearQR } from "../qr";
import { ETIQUETAS_TRANSPORTE } from "./modelo";

const ROJO = rgb(0.753, 0.129, 0.149), VINO = rgb(0.36, 0.05, 0.07), TINTA = rgb(0.09, 0.11, 0.15), GRIS = rgb(0.4, 0.43, 0.48), LINEA = rgb(0.86, 0.88, 0.9);
const fecha = (iso: string | null) => iso ? new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeStyle: "short", timeZone: "America/La_Paz" }).format(new Date(iso)) : "Sin registro";

/** Acta imprimible de una entrega realizada: datos, productos, transporte, recorrido y firma de quien recibió. */
export async function comprobanteEntrega(u: UsuarioPublico, id: string, origen: string) {
  const f = await obtenerFicha(u, "entregas", id);
  if (!f) throw new ErrorRegistro("No encontramos una entrega disponible para tu cuenta.", 404);
  if (!f.fechaEntrega) throw new ErrorRegistro("El acta se genera cuando la entrega ya se confirmó.", 409);
  const bd = await obtenerBase();
  const registro = await bd.collection("entregas").findOne({ _id: new ObjectId(id), ...alcanceOperaciones(u, "entregas") }, { projection: { "firmaRecepcion.imagen": 1 } });
  const firmaBin = registro?.firmaRecepcion?.imagen;
  const recorrido = await new ServicioRecorridos(bd).leer(u, id).catch(() => null);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Acta de entrega ${f.codigo}`); pdf.setAuthor("Banco de Alimentos de Bolivia · Cochabamba"); pdf.setCreator("Plataforma BAB");
  const normal = await pdf.embedFont(StandardFonts.Helvetica), negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pagina = pdf.addPage([595.28, 841.89]); const { width } = pagina.getSize(), M = 48;
  let y = 841.89;
  const limpio = (t: string, fuente: PDFFont) => [...t].map(c => { try { fuente.encodeText(c); return c; } catch { return "?"; } }).join("");
  const texto = (p: PDFPage, t: string, x: number, yy: number, o: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; max?: number } = {}) => {
    const fuente = o.bold ? negrita : normal, size = o.size ?? 10; let s = limpio(t, fuente);
    if (o.max) while (s.length > 1 && fuente.widthOfTextAtSize(s, size) > o.max) s = s.slice(0, -2) + "…";
    p.drawText(s, { x, y: yy, size, font: fuente, color: o.color ?? TINTA });
  };
  // Encabezado con la franja de la marca.
  pagina.drawRectangle({ x: 0, y: y - 86, width, height: 86, color: VINO });
  [ROJO, rgb(0.949, 0.702, 0.239), rgb(0.122, 0.541, 0.357), rgb(0.118, 0.373, 0.659)].forEach((c, i) => pagina.drawRectangle({ x: (width / 4) * i, y: y - 92, width: width / 4, height: 6, color: c }));
  texto(pagina, "Banco de Alimentos de Bolivia · Cochabamba", M, y - 36, { size: 11, color: rgb(1, 0.86, 0.86) });
  texto(pagina, `Acta de entrega ${f.codigo}`, M, y - 64, { size: 22, bold: true, color: rgb(1, 1, 1) });
  y -= 124;
  const seccion = (titulo: string) => { y -= 10; texto(pagina, titulo, M, y, { size: 12, bold: true, color: ROJO }); y -= 8; pagina.drawLine({ start: { x: M, y }, end: { x: width - M, y }, thickness: 1, color: LINEA }); y -= 18; };
  const pares = (datos: [string, string][]) => {
    for (let i = 0; i < datos.length; i += 2) {
      for (let j = 0; j < 2 && i + j < datos.length; j++) {
        const x = M + j * ((width - 2 * M) / 2);
        texto(pagina, datos[i + j][0], x, y, { size: 8.5, color: GRIS });
        texto(pagina, datos[i + j][1] || "Sin registro", x, y - 13, { size: 10.5, max: (width - 2 * M) / 2 - 12 });
      }
      y -= 34;
    }
  };
  seccion("Datos de la entrega");
  pares([["Organización receptora", f.contraparteNombreRegistrado || "Sin registro"], ["Lugar de entrega", f.lugar || ""],
    ["Fecha y hora de entrega", fecha(f.fechaEntrega)], ["Recibido por", f.recibidoPor || ""],
    ["Atenciones realizadas", f.beneficiariosAtendidos !== null ? String(f.beneficiariosAtendidos) : ""], ["Entregado por", f.responsableEntrega?.nombre || ""]]);
  seccion("Productos entregados");
  texto(pagina, "Lote", M, y, { size: 8.5, bold: true, color: GRIS }); texto(pagina, "Producto", M + 80, y, { size: 8.5, bold: true, color: GRIS });
  texto(pagina, "Cantidad entregada", width - M - 120, y, { size: 8.5, bold: true, color: GRIS }); y -= 16;
  for (const l of f.lineasEntrega.slice(0, 18)) {
    texto(pagina, l.lote?.codigo || "—", M, y, { size: 10 }); texto(pagina, l.lote?.producto || "Lote sin registro", M + 80, y, { size: 10, max: width - 2 * M - 220 });
    texto(pagina, `${l.entregada ?? 0} ${l.unidad || ""}`, width - M - 120, y, { size: 10, bold: true });
    y -= 6; pagina.drawLine({ start: { x: M, y }, end: { x: width - M, y }, thickness: 0.5, color: LINEA }); y -= 14;
  }
  if (f.lineasEntrega.length > 18) { texto(pagina, `… y ${f.lineasEntrega.length - 18} lotes más (ver expediente).`, M, y, { size: 9, color: GRIS }); y -= 16; }
  if (f.pesoTotalKg) { texto(pagina, `Peso total medido: ${f.pesoTotalKg} kg`, M, y, { size: 10 }); y -= 16; }
  y -= 8;
  seccion("Transporte y recorrido");
  const t = f.transporte;
  pares([["Medio de transporte", t ? ETIQUETAS_TRANSPORTE[t.tipo || ""] || t.tipo || "" : "No registrado"], ["Placa", t?.placa || (t ? "Sin placa" : "")],
    ["Conductor", t?.conductor || ""], ["Recorrido GPS", recorrido && recorrido.puntos.length > 1 ? `${(recorrido.metros / 1000).toFixed(1).replace(".", ",")} km · ${recorrido.puntos.length} puntos` : "Sin recorrido grabado"]]);
  seccion("Conformidad de quien recibe");
  const altoFirma = 90;
  pagina.drawRectangle({ x: M, y: y - altoFirma, width: 240, height: altoFirma, borderColor: LINEA, borderWidth: 1 });
  if (firmaBin) {
    const bytes: Uint8Array = firmaBin.buffer instanceof Uint8Array ? firmaBin.buffer : new Uint8Array(firmaBin.buffer);
    const img = await pdf.embedPng(bytes), esc = Math.min(228 / img.width, (altoFirma - 12) / img.height);
    pagina.drawImage(img, { x: M + 6 + (228 - img.width * esc) / 2, y: y - altoFirma + 6, width: img.width * esc, height: img.height * esc });
  } else texto(pagina, "Sin firma registrada en la plataforma", M + 30, y - 50, { size: 9, color: GRIS });
  const xd = M + 264;
  texto(pagina, "Firmó", xd, y - 8, { size: 8.5, color: GRIS }); texto(pagina, f.firma?.firmante || "—", xd, y - 22, { size: 11, bold: true });
  texto(pagina, "Fecha de la firma", xd, y - 44, { size: 8.5, color: GRIS }); texto(pagina, f.firma ? fecha(f.firma.fecha) : "—", xd, y - 58, { size: 10 });
  if (f.firma?.sha256) { texto(pagina, "Huella de la firma (SHA-256)", xd, y - 78, { size: 8.5, color: GRIS }); texto(pagina, f.firma.sha256.slice(0, 32), xd, y - 90, { size: 8 }); }
  y -= altoFirma + 30;
  const enlace = `${origen}/trazabilidad/${encodeURIComponent(f.codigo)}`;
  texto(pagina, "Verifica el recorrido completo de esta entrega en:", M, y, { size: 9, color: GRIS }); y -= 14;
  texto(pagina, enlace, M, y, { size: 10, bold: true, color: rgb(0.118, 0.373, 0.659), max: width - 2 * M - 110 });
  // Código QR con la misma dirección, para verificar la entrega desde el celular con el acta impresa.
  const modulos = crearQR(enlace), borde = 2, celda = Math.min(3, 84 / (modulos.length + 2 * borde));
  const lado = (modulos.length + 2 * borde) * celda, qx = width - M - lado, qy = Math.max(64, y - lado + 26);
  pagina.drawRectangle({ x: qx, y: qy, width: lado, height: lado, color: rgb(1, 1, 1), borderColor: LINEA, borderWidth: 0.5 });
  modulos.forEach((fila, r) => fila.forEach((oscuro, c) => {
    if (oscuro) pagina.drawRectangle({ x: qx + (c + borde) * celda, y: qy + lado - (r + borde + 1) * celda, width: celda + 0.15, height: celda + 0.15, color: TINTA });
  }));
  texto(pagina, "Escanea para verificar", qx, qy - 11, { size: 7.5, color: GRIS });
  pagina.drawLine({ start: { x: M, y: 46 }, end: { x: width - M, y: 46 }, thickness: 0.5, color: LINEA });
  texto(pagina, `Generado el ${fecha(new Date().toISOString())} por ${u.nombre}. Estado del expediente: ${f.estado.replace("_", " ")}.`, M, 32, { size: 8, color: GRIS, max: width - 2 * M });
  return { bytes: await pdf.save(), nombre: `acta-${f.codigo}.pdf` };
}
