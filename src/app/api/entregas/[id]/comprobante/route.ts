import { usuarioActual } from "@/lib/auth/http";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { comprobanteEntrega } from "@/lib/inventario/comprobante";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return new Response("Inicia sesión para continuar.", { status: 401 });
  try {
    const { bytes, nombre } = await comprobanteEntrega(u, (await params).id, new URL(request.url).origin);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${nombre}"`, "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    if (e instanceof ErrorRegistro) return new Response(e.message, { status: e.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    throw e;
  }
}
