"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CoincidenciaImagen } from "@/lib/documentos/busqueda-imagen";

const ESTADOS: Record<string, string> = { programada: "Programada", por_documentar: "Por documentar", recibida: "Recibida · por revisar",
  entregada: "Entregada · por revisar", observada: "Con observaciones", completada: "Completada", cancelada: "Cancelada" };
const fechaCorta = (iso: string | null) => iso ? new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/La_Paz" }).format(new Date(iso)) : "Sin fecha";

type Respuesta = { resultados: CoincidenciaImagen[]; revisadas: number; sinHuella: number };

export function BuscadorImagen() {
  const [vista, setVista] = useState(""), [estado, setEstado] = useState<"inicio" | "buscando" | "listo">("inicio");
  const [datos, setDatos] = useState<Respuesta | null>(null), [error, setError] = useState(""), [arrastre, setArrastre] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista); }, [vista]);
  function quitar() {
    setVista(""); setDatos(null); setError(""); setEstado("inicio");
    if (entrada.current) entrada.current.value = "";
  }
  async function buscar(archivo: File | undefined) {
    if (!archivo) return;
    setError(""); setDatos(null);
    if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) { setError("Elige una fotografía JPEG, PNG o WebP."); return; }
    if (archivo.size > 10 * 1024 * 1024) { setError("La fotografía supera 10 MB."); return; }
    setVista(URL.createObjectURL(archivo)); setEstado("buscando");
    try {
      const res = await fetch("/api/busqueda-imagen", { method: "POST", headers: { "Content-Type": archivo.type }, body: archivo });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No pudimos buscar con esta fotografía.");
      setDatos(json); setEstado("listo");
    } catch (e) { setError(e instanceof Error ? e.message : "No pudimos buscar con esta fotografía."); setEstado("inicio"); }
  }
  return <div className="buscador-imagen">
    <label className={`zona-foto${arrastre ? " arrastre" : ""}${vista ? " con-foto" : ""}`}
      onDragOver={e => { e.preventDefault(); setArrastre(true); }} onDragLeave={() => setArrastre(false)}
      onDrop={e => { e.preventDefault(); setArrastre(false); void buscar(e.dataTransfer.files[0]); }}>
      <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only"
        onChange={e => { void buscar(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {vista ? <img src={vista} alt="Fotografía que estás buscando" /> : <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>}
      <span className="zona-foto-texto"><strong>{vista ? "Buscar con otra foto" : "Arrastra una foto aquí o elígela"}</strong>
        <small>En el celular puedes tomarla con la cámara. JPEG, PNG o WebP, hasta 10 MB.</small></span>
      {estado === "buscando" && <span className="zona-foto-escaneo" aria-hidden="true" />}
      {vista && estado !== "buscando" && <button type="button" className="button button-secondary zona-foto-quitar"
        onClick={e => { e.preventDefault(); e.stopPropagation(); quitar(); }}>Quitar foto</button>}
    </label>
    <div aria-live="polite">
      {estado === "buscando" && <p className="record-note">Comparando con las fotografías de los expedientes…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {datos && <>
        <p className="record-note">{datos.resultados.length ? `${datos.resultados.length} ${datos.resultados.length === 1 ? "coincidencia" : "coincidencias"}` : "Sin coincidencias"} entre {datos.revisadas} fotografías revisadas.
          {datos.sinHuella > 0 && ` ${datos.sinHuella} fotos antiguas aún no están indexadas.`}</p>
        {datos.resultados.length === 0 && <div className="operation-notice blue"><strong>No encontramos esta foto</strong>
          <p>La búsqueda reconoce la misma fotografía o una muy parecida (recortada, con otro tamaño o brillo). Una foto distinta del mismo producto no siempre coincide; en ese caso busca por código o donante en Donaciones.</p></div>}
        <ul className="resultados-foto">{datos.resultados.map(r => <li key={r.archivoId}>
          <Link href={`/${r.entidad}/${r.operacionId}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/archivos/${r.archivoId}`} alt={r.descripcion || `Fotografía de ${r.codigo}`} loading="lazy" />
            <span className={`similitud similitud-${r.nivel.replace(" ", "-")}`}>{r.similitud} % · {r.nivel}</span>
            <span className="resultado-foto-cuerpo"><strong>{r.codigo}</strong><span>{r.entidad === "donaciones" ? "Donación de" : "Entrega a"} {r.contraparte}</span>
              {r.producto && <span>Lote: {r.producto}</span>}<small>{fechaCorta(r.fecha)} · {ESTADOS[r.estado] || r.estado}</small></span>
          </Link></li>)}</ul>
      </>}
    </div>
  </div>;
}
