import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame } from "@/components/app-frame";
import { obtenerBase } from "@/lib/db";
import { alcanceOperaciones } from "@/lib/operaciones/modelo";
import { EstadoOperacion, fechaVisible } from "@/components/operaciones/presentacion";
import type { ParametrosPagina } from "@/components/operaciones/lista";
import { AntesDespues } from "@/components/informes/antes-despues";
export const dynamic = "force-dynamic";
export const metadata = { title: "Trazabilidad" };
export default async function BuscarTrazabilidad({ searchParams }: { searchParams: ParametrosPagina }) {
  const usuario = await exigirUsuario(), q = (await searchParams).codigo;
  if (usuario.rol === "voluntario") notFound();
  const codigo = typeof q === "string" ? q.trim().toUpperCase() : "";
  if (/^ENT-\d{4}-\d{4}$/.test(codigo)) redirect(`/trazabilidad/${encodeURIComponent(codigo)}`);
  const recientes = await (await obtenerBase()).collection("entregas").find({ ...alcanceOperaciones(usuario, "entregas"), fechaEntrega: { $type: "date" } },
    { projection: { codigo: 1, "organizacion.nombre": 1, fechaEntrega: 1, estado: 1 } }).sort({ fechaEntrega: -1 }).limit(8).toArray();
  return <AppFrame usuario={usuario} pagina="trazabilidad">
    <div className="page-heading"><div><span className="eyebrow text-red">Del origen a la entrega</span><h1><mark className="resalte">Trazabilidad</mark></h1>
      <p>Desde una entrega se vuelve al lote, a la donación y al convenio que la amparó, con el vehículo y la firma de quien recibió.</p></div></div>
    <section className="panel-card traza-buscar">
      <form action="/trazabilidad" className="traza-form"><label htmlFor="codigo">Código de entrega</label>
        <div><input id="codigo" name="codigo" placeholder="ENT-2026-0027" defaultValue={codigo} pattern="[Ee][Nn][Tt]-\d{4}-\d{4}" required autoComplete="off" />
          <button className="button" type="submit">Ver recorrido</button></div>
        {codigo && <p className="form-error" role="alert">Escribe el código completo, por ejemplo ENT-2026-0027.</p>}</form>
    </section>
    <section className="panel-card"><h2>Entregas recientes</h2>
      {recientes.length ? <ul className="traza-recientes">{recientes.map(e => <li key={String(e._id)}><Link href={`/trazabilidad/${encodeURIComponent(e.codigo)}`}>
        <strong className="codigo">{e.codigo}</strong><span>{e.organizacion?.nombre}</span><small>{fechaVisible(e.fechaEntrega instanceof Date ? e.fechaEntrega.toISOString() : null)}</small>
        <EstadoOperacion estado={e.estado} /></Link></li>)}</ul> : <p className="muted-copy">Todavía no hay entregas realizadas visibles para tu cuenta.</p>}
    </section>
    <AntesDespues codigo={recientes.find(e => e.codigo === "ENT-2026-0024")?.codigo || recientes[0]?.codigo || "ENT-2026-0024"} />
  </AppFrame>;
}
