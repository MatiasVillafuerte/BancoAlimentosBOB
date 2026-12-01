import { confirmarConfiguracion, desactivarDosPasos, iniciarConfiguracion } from "@/lib/auth/dos-pasos";
import { comprobarOrigen, leerJson, respuesta, respuestaError, usuarioActual } from "@/lib/auth/http";
export const runtime = "nodejs";

// Activar o desactivar la verificación en dos pasos de la propia cuenta.
export async function POST(request: Request) {
  try {
    if (!comprobarOrigen(request)) return respuesta({ error: "Origen de solicitud no permitido." }, 403);
    const usuario = await usuarioActual();
    if (!usuario) return respuesta({ error: "Tu sesión terminó. Vuelve a ingresar." }, 401);
    const datos = await leerJson(request);
    if (datos?.accion === "iniciar") return respuesta(await iniciarConfiguracion(usuario));
    if (datos?.accion === "confirmar") { await confirmarConfiguracion(usuario.id, datos.codigo); return respuesta({ activo: true }); }
    if (datos?.accion === "desactivar") { await desactivarDosPasos(usuario.id, datos.codigo); return respuesta({ activo: false }); }
    return respuesta({ error: "Acción no válida." }, 400);
  } catch (error) { return respuestaError(error); }
}
