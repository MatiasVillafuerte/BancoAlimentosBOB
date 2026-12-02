import { ErrorAcceso } from "@/lib/auth/core";
import { comprobarOrigen, leerJson, respuesta, respuestaError, usuarioActual } from "@/lib/auth/http";
import { obtenerBase } from "@/lib/db";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { ServicioRecorridos } from "@/lib/recorridos/servicio";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function error(e: unknown) {
  if (e instanceof ErrorRegistro) return respuesta({ error: e.message }, e.status);
  if (e instanceof ErrorAcceso && e.codigo === "datos") return respuesta({ error: "Envía datos válidos del recorrido." }, 400);
  return respuestaError(e);
}
export async function GET(_r: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const u = await usuarioActual(); if (!u) throw new ErrorAcceso("sesion");
    return respuesta(await new ServicioRecorridos(await obtenerBase()).leer(u, (await params).id));
  } catch (e) { return error(e); }
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!comprobarOrigen(request)) throw new ErrorRegistro("Origen de solicitud no permitido.", 403);
    const u = await usuarioActual(); if (!u) throw new ErrorAcceso("sesion");
    return respuesta(await new ServicioRecorridos(await obtenerBase()).registrar(u, (await params).id, await leerJson(request, 32768)));
  } catch (e) { return error(e); }
}
