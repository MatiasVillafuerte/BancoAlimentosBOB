import { usuarioActual } from "@/lib/auth/http";
import { ErrorRegistro } from "@/lib/registros/modelo";
import { EXPORTABLES, exportar, type Exportable } from "@/lib/exportar";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const u = await usuarioActual();
  if (!u) return new Response("Inicia sesión para continuar.", { status: 401 });
  const p = new URL(request.url).searchParams, tipo = p.get("tipo") || "";
  if (!EXPORTABLES.includes(tipo as Exportable)) return new Response("Tipo de exportación no válido.", { status: 400 });
  try {
    const { bytes, nombre } = await exportar(u, tipo as Exportable, p.get("estado") || "");
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    if (e instanceof ErrorRegistro) return new Response(e.message, { status: e.status });
    throw e;
  }
}
