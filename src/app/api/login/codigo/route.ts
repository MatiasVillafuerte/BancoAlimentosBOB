import { resolverDesafio } from "@/lib/auth/dos-pasos";
import { auth, comprobarOrigen, establecerCookie, leerJson, respuesta, respuestaError } from "@/lib/auth/http";
export const runtime = "nodejs";

// Segundo paso del ingreso: el código de la app autenticadora.
export async function POST(request: Request) {
  try {
    if (!comprobarOrigen(request)) return respuesta({ error: "Origen de solicitud no permitido." }, 403);
    const datos = await leerJson(request);
    const usuario = await resolverDesafio(datos?.desafio, datos?.codigo);
    const acceso = await auth.abrirSesion(usuario);
    const res = respuesta({ usuario: acceso.usuario });
    establecerCookie(res, acceso.cookie, acceso.expiraEn);
    return res;
  } catch (error) { return respuestaError(error); }
}
