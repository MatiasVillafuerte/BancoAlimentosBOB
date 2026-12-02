import "server-only";
import type { UsuarioPublico } from "../auth/types";
import { obtenerBase } from "../db";
import { aDatos, claveFila, leerArchivo, nombreNormal, type TipoImportable } from "../importar";
import { servicioRegistros } from "./consultas";
import { donanteSchema, ErrorRegistro, organizacionSchema, puedeGestionar, validar } from "./modelo";

export interface FilaImportada { numero: number; nombre: string; estado: "nueva" | "ya_existe" | "error"; motivo?: string }

/**
 * Revisa un archivo (confirmar = false) o lo importa (confirmar = true).
 * Cada fila pasa por las mismas reglas que el formulario normal.
 */
export async function importarCatalogo(usuario: UsuarioPublico, tipo: TipoImportable, nombreArchivo: string, bytes: Buffer, confirmar: boolean) {
  if (tipo === "organizaciones" && !puedeGestionar(usuario.rol)) throw new ErrorRegistro("Solo coordinación y administración pueden importar organizaciones.", 403);
  let filas;
  try { filas = leerArchivo(nombreArchivo, bytes, tipo); }
  catch (e) { throw new ErrorRegistro(e instanceof Error ? e.message : "No pudimos leer el archivo."); }

  // Nombres que ya existen en el catálogo, para no duplicarlos.
  const bd = await obtenerBase();
  const existentes = new Set((await bd.collection(tipo).find({}, { projection: { nombre: 1 } }).limit(20000).toArray())
    .map(d => nombreNormal(String(d.nombre || ""))));
  const vistos = new Set<string>();
  const servicio = await servicioRegistros();
  const resultado: FilaImportada[] = [];

  const pendientes: { numero: number; nombre: string; datos: Record<string, unknown> }[] = [];
  for (const f of filas) {
    const nombre = f.datos.nombre || "(sin nombre)";
    try {
      const datos = aDatos(tipo, f.datos);
      const entrada = { ...datos, claveOperacion: claveFila(bytes, f.numero) };
      if (tipo === "donantes") validar(donanteSchema, entrada); else validar(organizacionSchema, entrada);
      if (tipo === "donantes" && usuario.rol === "voluntario" && datos.tipo !== "persona") throw new Error("Voluntariado solo puede registrar personas donantes.");
      const k = nombreNormal(nombre);
      if (existentes.has(k) || vistos.has(k)) { resultado.push({ numero: f.numero, nombre, estado: "ya_existe", motivo: "Ya existe uno con ese nombre." }); continue; }
      vistos.add(k);
      pendientes.push({ numero: f.numero, nombre, datos });
    } catch (e) {
      resultado.push({ numero: f.numero, nombre, estado: "error", motivo: e instanceof Error ? e.message : "Fila no válida." });
    }
  }

  if (!confirmar) for (const p of pendientes) resultado.push({ numero: p.numero, nombre: p.nombre, estado: "nueva" });
  else {
    // De cinco en cinco para no tardar demasiado.
    for (let i = 0; i < pendientes.length; i += 5) {
      await Promise.all(pendientes.slice(i, i + 5).map(async p => {
        const entrada = { ...p.datos, claveOperacion: claveFila(bytes, p.numero) };
        try {
          if (tipo === "donantes") await servicio.crearDonante(usuario, entrada); else await servicio.crearOrganizacion(usuario, entrada);
          resultado.push({ numero: p.numero, nombre: p.nombre, estado: "nueva" });
        } catch (e) {
          resultado.push({ numero: p.numero, nombre: p.nombre, estado: "error", motivo: e instanceof ErrorRegistro ? e.message : "No se pudo guardar esta fila." });
        }
      }));
    }
  }
  resultado.sort((a, b) => a.numero - b.numero);
  const cuenta = (e: FilaImportada["estado"]) => resultado.filter(r => r.estado === e).length;
  return { confirmado: confirmar, total: resultado.length, nuevas: cuenta("nueva"), yaExisten: cuenta("ya_existe"), conError: cuenta("error"), filas: resultado };
}
