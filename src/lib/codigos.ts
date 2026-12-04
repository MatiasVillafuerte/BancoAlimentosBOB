import type { ClientSession, Db } from "mongodb";

// Códigos legibles y correlativos, como pide el diseño: DON-2026-0031, ENT-2026-0026, L-0022.
// Se calculan dentro de la transacción que crea el registro; el índice único de codigo
// impide que dos operaciones simultáneas guarden el mismo número.
export async function siguienteCodigo(bd: Db, coleccion: string, prefijo: string, session?: ClientSession, saltar = 0) {
  const ultimo = await bd.collection(coleccion).find({ codigo: { $regex: `^${prefijo}\\d{4}$` } }, { session, projection: { codigo: 1 } })
    .sort({ codigo: -1 }).limit(1).next();
  const numero = ultimo ? Number(String(ultimo.codigo).slice(prefijo.length)) : 0;
  return prefijo + String(numero + 1 + saltar).padStart(4, "0");
}

/** Interpreta lo que se escribió en el buscador de la barra superior.
 *  Acepta el código completo (DON-2026-0031, ENT-2026-0026, L-0022) o abreviado (don 31, ent-26, l22). */
export function interpretarCodigo(texto: string): { coleccion: "donaciones" | "entregas" | "lotes"; patron: RegExp } | null {
  const t = texto.trim().toUpperCase().replace(/\s+/g, "-");
  const op = /^(DON|ENT)-?(?:(\d{4})-)?(\d{1,4})$/.exec(t);
  if (op) {
    const anio = op[2] ? op[2] : String.raw`\d{4}`, numero = op[3].padStart(4, "0");
    return { coleccion: op[1] === "DON" ? "donaciones" : "entregas", patron: new RegExp(`^${op[1]}-${anio}-${numero}$`) };
  }
  const lote = /^L-?(\d{1,4})$/.exec(t);
  if (lote) return { coleccion: "lotes", patron: new RegExp(`^L-${lote[1].padStart(4, "0")}$`) };
  return null;
}
