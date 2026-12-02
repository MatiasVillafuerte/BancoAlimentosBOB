import { comprobarOrigen, leerJson, respuesta, respuestaError } from "@/lib/auth/http";
import { obtenerBase } from "@/lib/db";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { registrarSolicitud } from "@/lib/registros/solicitudes";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!comprobarOrigen(request)) return respuesta({ error: "Origen de solicitud no permitido." }, 403);
    await registrarSolicitud(await obtenerBase(), await leerJson(request));
    return respuesta({ ok: true });
  } catch (e) { return e instanceof ErrorRegistro ? respuesta({ error: e.message }, e.status) : respuestaError(e); }
}
