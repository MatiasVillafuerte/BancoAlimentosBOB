import { ErrorAcceso } from "@/lib/auth/core";
import { comprobarOrigen, respuesta, respuestaError, usuarioActual } from "@/lib/auth/http";
import { MAX_ARCHIVO, plantilla, type TipoImportable } from "@/lib/importar";
import { importarCatalogo } from "@/lib/registros/importacion";
import { ErrorRegistro } from "@/lib/registros/modelo";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tipoValido = (t: unknown): t is TipoImportable => t === "donantes" || t === "organizaciones";

// Descarga la plantilla de Excel con los títulos de columna.
export async function GET(request: Request) {
  const u = await usuarioActual();
  if (!u) return new Response("Inicia sesión para continuar.", { status: 401 });
  const tipo = new URL(request.url).searchParams.get("tipo");
  if (!tipoValido(tipo)) return new Response("Tipo no válido.", { status: 400 });
  return new Response(Buffer.from(plantilla(tipo)), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="plantilla-${tipo}.xlsx"`, "Cache-Control": "private, no-store" } });
}

// Revisa (confirmar != "si") o importa (confirmar = "si") el archivo subido.
export async function POST(request: Request) {
  try {
    if (!comprobarOrigen(request)) throw new ErrorRegistro("Origen de solicitud no permitido.", 403);
    const u = await usuarioActual();
    if (!u) throw new ErrorAcceso("sesion");
    if (Number(request.headers.get("content-length") || 0) > MAX_ARCHIVO + 50_000) throw new ErrorRegistro("El archivo supera 1 MB.", 413);
    const f = await request.formData();
    const archivo = f.get("archivo"), tipo = f.get("tipo");
    if (!(archivo instanceof File) || !tipoValido(tipo)) throw new ErrorRegistro("Elige un archivo y el tipo de catálogo.");
    if (archivo.size > MAX_ARCHIVO) throw new ErrorRegistro("El archivo supera 1 MB.", 413);
    const bytes = Buffer.from(await archivo.arrayBuffer());
    return respuesta(await importarCatalogo(u, tipo, archivo.name, bytes, f.get("confirmar") === "si"));
  } catch (e) {
    if (e instanceof ErrorRegistro) return respuesta({ error: e.message }, e.status);
    return respuestaError(e);
  }
}
