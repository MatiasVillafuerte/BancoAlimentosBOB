import { ObjectId } from "mongodb";
import { usuarioActual } from "@/lib/auth/http";
import { obtenerBase } from "@/lib/db";
import { alcanceOperaciones } from "@/lib/operaciones/modelo";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Devuelve la firma de conformidad de una entrega visible para la cuenta. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioActual();
  if (!usuario) return new Response("Inicia sesión para continuar.", { status: 401 });
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return new Response("No encontrado.", { status: 404 });
  const bd = await obtenerBase();
  const entrega = await bd.collection("entregas").findOne({ _id: new ObjectId(id), ...alcanceOperaciones(usuario, "entregas") },
    { projection: { "firmaRecepcion.imagen": 1, "firmaRecepcion.sha256": 1 } });
  const imagen = entrega?.firmaRecepcion?.imagen;
  if (!imagen) return new Response("Esta entrega no tiene firma registrada.", { status: 404 });
  const bytes: Uint8Array = imagen.buffer instanceof Uint8Array ? imagen.buffer : imagen.read?.(0, imagen.length()) ?? new Uint8Array();
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff", ETag: `"${entrega.firmaRecepcion.sha256}"`, "Content-Disposition": "inline" } });
}
