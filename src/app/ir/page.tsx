import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame } from "@/components/app-frame";
import { obtenerBase } from "@/lib/db";
import { alcanceOperaciones } from "@/lib/operaciones/modelo";
import { interpretarCodigo } from "@/lib/codigos";
import type { ParametrosPagina } from "@/components/operaciones/lista";
export const dynamic = "force-dynamic";
export const metadata = { title: "Buscar por código" };

export default async function IrACodigo({ searchParams }: { searchParams: ParametrosPagina }) {
  const usuario = await exigirUsuario(), q = (await searchParams).codigo;
  const texto = typeof q === "string" ? q.slice(0, 40) : "";
  const codigo = interpretarCodigo(texto);
  if (codigo) {
    // Solo se buscan registros que esta persona ya puede abrir: el buscador no revela códigos ajenos.
    const alcance = codigo.coleccion === "lotes" ? {} : alcanceOperaciones(usuario, codigo.coleccion);
    const encontrado = await (await obtenerBase()).collection(codigo.coleccion)
      .find({ ...alcance, codigo: { $regex: codigo.patron } }, { projection: { _id: 1 } }).sort({ codigo: -1 }).limit(1).next();
    if (encontrado) redirect(`/${codigo.coleccion === "lotes" ? "inventario" : codigo.coleccion}/${String(encontrado._id)}`);
  }
  return <AppFrame usuario={usuario} pagina="ir">
    <div className="page-heading"><div><span className="eyebrow text-red">Buscador</span><h1>Buscar por <mark className="resalte">código</mark></h1>
      <p>Escribe el código de una donación, un lote o una entrega y se abre su ficha.</p></div></div>
    <section className="panel-card traza-buscar">
      <form action="/ir" className="traza-form" role="search"><label htmlFor="codigo-ir">Código</label>
        <div><input id="codigo-ir" name="codigo" placeholder="DON-2026-0031" defaultValue={texto} required autoComplete="off" maxLength={40} />
          <button className="button" type="submit">Abrir</button></div>
        {texto && <p className="form-error" role="alert">{codigo ? `No encontramos «${texto}» entre los registros que puedes ver.` : "Ese texto no parece un código. Usa DON-, L- o ENT-."}</p>}</form>
      <ul className="ir-ejemplos">
        <li><span className="codigo">DON-2026-0031</span> o <span className="codigo">don 31</span> abre una donación</li>
        <li><span className="codigo">L-0022</span> o <span className="codigo">L22</span> abre un lote del inventario</li>
        <li><span className="codigo">ENT-2026-0026</span> o <span className="codigo">ent 26</span> abre una entrega</li>
      </ul>
      {usuario.rol !== "voluntario" && <p className="muted-copy">Para ver el recorrido completo de una entrega, usa <Link href="/trazabilidad">Trazabilidad</Link>.</p>}
    </section>
  </AppFrame>;
}
