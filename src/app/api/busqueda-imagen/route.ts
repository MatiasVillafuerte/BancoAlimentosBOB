import { ErrorAcceso } from "@/lib/auth/core";
import { comprobarOrigen, respuesta, respuestaError, usuarioActual } from "@/lib/auth/http";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { buscarPorImagen } from "@/lib/documentos/busqueda-imagen";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BYTES = 10 * 1024 * 1024;
/** Recibe la fotografía como cuerpo binario (Content-Type image/*) y devuelve las fotos parecidas. */
export async function POST(request: Request) {
  try {
    if (!comprobarOrigen(request)) throw new ErrorRegistro("Origen de solicitud no permitido.", 403);
    const usuario = await usuarioActual();
    if (!usuario) throw new ErrorAcceso("sesion");
    if (!/^image\/(jpeg|png|webp)$/.test(request.headers.get("content-type") || "")) throw new ErrorRegistro("Sube una fotografía JPEG, PNG o WebP.", 415);
    if (Number(request.headers.get("content-length") || 0) > MAX_BYTES) throw new ErrorRegistro("La fotografía supera 10 MB.", 413);
    const bytes = Buffer.from(await request.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) throw new ErrorRegistro("La fotografía está vacía o supera 10 MB.", 413);
    return respuesta(await buscarPorImagen(usuario, bytes));
  } catch (e) {
    if (e instanceof ErrorRegistro) return respuesta({ error: e.message }, e.status);
    return respuestaError(e);
  }
}
