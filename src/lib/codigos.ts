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
