"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Fila = { numero: number; nombre: string; estado: "nueva" | "ya_existe" | "error"; motivo?: string };
type Resultado = { confirmado: boolean; total: number; nuevas: number; yaExisten: number; conError: number; filas: Fila[] };
const ESTADO = { nueva: "Se creará", ya_existe: "Ya existe", error: "Con error" };

// Sube un Excel o CSV: primero se revisa, y solo después de confirmar se guarda.
export function ImportarExcel({ tipo }: { tipo: "donantes" | "organizaciones" }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function enviar(confirmar: boolean) {
    if (!archivo) return;
    setCargando(true); setError("");
    const f = new FormData();
    f.set("archivo", archivo); f.set("tipo", tipo); f.set("confirmar", confirmar ? "si" : "no");
    try {
      const res = await fetch("/api/importar", { method: "POST", body: f });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No pudimos procesar el archivo.");
      setResultado(data);
      if (confirmar) router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "No pudimos procesar el archivo."); }
    finally { setCargando(false); }
  }
  function revisar(e: FormEvent) { e.preventDefault(); setResultado(null); enviar(false); }

  if (!abierto) return <button className="button button-secondary" type="button" onClick={() => setAbierto(true)}>Importar desde Excel</button>;
  return <section className="panel-card registro-editor" aria-labelledby="titulo-importar">
    <div className="registro-encabezado"><div><span className="eyebrow text-red">Importar</span><h2 id="titulo-importar">Cargar {tipo} desde Excel</h2></div>
      <button className="button button-secondary" type="button" disabled={cargando} onClick={() => { setAbierto(false); setResultado(null); setArchivo(null); setError(""); }}>Cerrar</button></div>
    <ol className="importar-pasos">
      <li><a className="record-link" href={`/api/importar?tipo=${tipo}`}>Descarga la plantilla</a> y copia tus datos debajo de los títulos (máximo 200 filas).</li>
      <li>Súbela aquí. Primero se revisa y no se guarda nada.</li>
      <li>Si todo está bien, confirma la importación.</li></ol>
    <form onSubmit={revisar} className="importar-formulario">
      <label className="registro-campo"><span>Archivo .xlsx o .csv</span>
        <input type="file" accept=".xlsx,.csv" required onChange={e => { setArchivo(e.target.files?.[0] || null); setResultado(null); }} /></label>
      <button className="button" type="submit" disabled={!archivo || cargando}>{cargando && !resultado ? "Revisando…" : "Revisar archivo"}</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {resultado && <div role="status">
      <p><strong>{resultado.confirmado ? "Importación terminada" : "Revisión terminada"}:</strong> {resultado.nuevas} {resultado.confirmado ? "creados" : "se crearán"}, {resultado.yaExisten} ya existían, {resultado.conError} con error.</p>
      <div className="table-scroll"><table className="operations-table"><thead><tr><th>Fila</th><th>Nombre</th><th>Resultado</th></tr></thead><tbody>
        {resultado.filas.map(r => <tr key={r.numero}><td>{r.numero}</td><td>{r.nombre}</td>
          <td><span className={`badge ${r.estado === "nueva" ? "green" : ""}`}>{ESTADO[r.estado]}</span>{r.motivo && <small>{r.motivo}</small>}</td></tr>)}</tbody></table></div>
      {!resultado.confirmado && resultado.nuevas > 0 && <button className="button" type="button" disabled={cargando} onClick={() => enviar(true)}>
        {cargando ? "Importando…" : `Importar ${resultado.nuevas} registros`}</button>}
      {!resultado.confirmado && resultado.nuevas === 0 && <p className="muted-copy">No hay filas nuevas para importar. Corrige el archivo y súbelo otra vez.</p>}
    </div>}
  </section>;
}
