"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Area, Campo, SelectorDonante, dato, opcional, useGuardar } from "./campos";
import { Pasos, pasoValido } from "../pasos";
import { CATEGORIAS, ZONAS_RECEPCION, type FichaCatalogo } from "@/lib/registros/modelo";

function SelectorConvenio({ donanteId, valor, onChange, fecha }: { donanteId: string; valor: string; onChange: (v: string) => void; fecha: string }) {
  const [resultado, setResultado] = useState<{ registros: FichaCatalogo[]; paginas: number; total: number }>({ registros: [], paginas: 0, total: 0 });
  const [pagina, setPagina] = useState(1);
  const [seleccion, setSeleccion] = useState<FichaCatalogo | undefined>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!donanteId) return;
    const abort = new AbortController();
    async function cargar() {
      try {
        const res = await fetch(`/api/convenios?donanteId=${donanteId}&pagina=${pagina}`, { signal: abort.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No pudimos consultar los convenios.");
        setResultado(data); setError("");
      } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "No pudimos consultar los convenios."); }
    }
    void cargar(); return () => abort.abort();
  }, [donanteId, pagina]);
  const opciones = seleccion && valor === seleccion.id && !resultado.registros.some(r => r.id === valor) ? [seleccion, ...resultado.registros] : resultado.registros;
  const dia = fecha.slice(0, 10);
  const vigente = (c: FichaCatalogo) => !!c.desde && c.desde <= dia && (!c.hasta || c.hasta >= dia);
  return <div className="registro-ancho"><label className="registro-campo"><span>Convenio (opcional)</span>
    <select value={valor} disabled={!donanteId} onChange={e => { onChange(e.target.value); setSeleccion(opciones.find(c => c.id === e.target.value)); }}>
      <option value="">Sin convenio / donación ocasional</option>
      {opciones.map(c => <option key={c.id} value={c.id} disabled={!vigente(c)}>{c.codigo} · v{c.version} · {c.nombre}{!vigente(c) ? " (fuera de vigencia)" : ""}</option>)}
    </select><small>Solo son aplicables las versiones del donante vigentes en la fecha de recepción.</small></label>
    {donanteId && <div className="selector-paginas"><small>{resultado.total} versiones · página {pagina}</small>
      <button type="button" disabled={pagina <= 1} onClick={() => setPagina(p => p - 1)}>Anterior</button>
      <button type="button" disabled={pagina >= resultado.paginas} onClick={() => setPagina(p => p + 1)}>Siguiente</button></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}

export function FormularioRecepcion({ ahora, autor }: { ahora: string; autor: string }) {
  const router = useRouter();
  const [donanteId, setDonante] = useState("");
  const [convenioId, setConvenio] = useState("");
  const [fecha, setFecha] = useState(ahora);
  const [lotes, setLotes] = useState([1]);
  const siguiente = useRef(2);
  const { guardar, pendiente, error, incierto } = useGuardar();
  const [guardada, setGuardada] = useState(false);
  const [paso, setPaso] = useState(0), [aviso, setAviso] = useState(""), [nombreDonante, setNombreDonante] = useState("");
  const [resumenLeido, setResumen] = useState<{ id: number; producto: string; cantidad: string; unidad: string; vence: string }[]>([]);
  // Al quitar un lote, su fila desaparece del resumen sin esperar a que se escriba otra cosa.
  const resumen = resumenLeido.filter(r => lotes.includes(r.id));
  const secciones = useRef<(HTMLElement | null)[]>([]);
  const PASOS = ["Origen", "Productos", "Confirmar"], ultimo = paso === PASOS.length - 1;
  function leerResumen(form: HTMLFormElement) {
    const f = new FormData(form);
    setResumen(lotes.map(id => ({ id, producto: String(f.get(`producto-${id}`) || ""), cantidad: String(f.get(`cantidad-${id}`) || ""),
      unidad: String(f.get(`unidad-${id}`) || ""), vence: String(f.get(`fechaVencimiento-${id}`) || "") })));
  }
  function avanzar() {
    if (paso === 0 && !donanteId) { setAviso("Elige el donante en la lista «Donante» antes de continuar. Si no aparece, escríbelo en «Buscar donante» o regístralo."); secciones.current[0]?.querySelector<HTMLSelectElement>("select")?.focus(); return; }
    if (!pasoValido(secciones.current[paso])) return;
    setAviso(""); setPaso(p => Math.min(p + 1, PASOS.length - 1)); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (guardada) return;
    if (!ultimo) { avanzar(); return; }
    const f = new FormData(e.currentTarget);
    const datos = { donanteId, convenioId: convenioId || undefined, fechaRecepcion: fecha, observaciones: opcional(f, "observaciones"),
      lotes: lotes.map(id => ({ producto: dato(f, `producto-${id}`), categoria: dato(f, `categoria-${id}`),
        cantidad: Number(dato(f, `cantidad-${id}`)), unidad: dato(f, `unidad-${id}`), zona: dato(f, `zona-${id}`),
        conservacion: dato(f, `conservacion-${id}`), fechaVencimiento: opcional(f, `fechaVencimiento-${id}`),
        pesoKg: opcional(f, `pesoKg-${id}`) ? Number(dato(f, `pesoKg-${id}`)) : undefined,
        marca: opcional(f, `marca-${id}`), codigoLote: opcional(f, `codigoLote-${id}`) })) };
    const res = await guardar("/api/donaciones", datos);
    if (res) { setGuardada(true); router.push(`/donaciones/${res.id}`); router.refresh(); }
  }
  /** Ubica el lote en la zona que exige la regla del servidor al cambiar su categoría o conservación. */
  function ajustarZona(campo: HTMLElement) {
    const nombre = (campo as HTMLSelectElement).name || "", [tipo, id] = nombre.split("-");
    if (tipo !== "categoria" && tipo !== "conservacion") return;
    const form = campo.closest("form"), zona = form?.querySelector<HTMLSelectElement>(`select[name="zona-${id}"]`);
    const categoria = form?.querySelector<HTMLSelectElement>(`select[name="categoria-${id}"]`)?.value;
    const conservacion = form?.querySelector<HTMLSelectElement>(`select[name="conservacion-${id}"]`)?.value;
    if (!zona) return;
    if (conservacion === "refrigerado") zona.value = "Z3";
    else if (categoria === "limpieza") zona.value = "Z4";
    else if (zona.value === "Z4" && categoria !== "otro") zona.value = "Z1";
  }
  const conVence = resumen.filter(r => r.vence).length;
  return <form onSubmit={enviar} onChange={e => ajustarZona(e.target as HTMLElement)} onInput={e => { if ((e.target as HTMLElement).tagName !== "SELECT") leerResumen(e.currentTarget); }} aria-busy={pendiente || guardada} noValidate={!ultimo} className="form-pasos">
    <Pasos pasos={PASOS} actual={paso} irA={i => setPaso(i)} />
    <div className="form-pasos-cuerpo"><fieldset className="registro-fieldset" disabled={pendiente || incierto || guardada}>
      <section className="panel-card recepcion-seccion paso-cuerpo" hidden={paso !== 0} ref={el => { secciones.current[0] = el; }}><div className="registro-paso"><span>1</span><div><h2>Origen de la donación</h2><p>Identifica quién dona y cuándo llegaron los productos.</p></div></div>
        <div className="registro-grid"><SelectorDonante valor={donanteId} onChange={id => { setDonante(id); setConvenio(""); if (id) setAviso("");
            setNombreDonante(id ? secciones.current[0]?.querySelector<HTMLSelectElement>("select")?.selectedOptions[0]?.text || "Seleccionado" : ""); }} />
          <p className="registro-ancho registro-enlace">¿No está registrado? <Link href="/catalogos/donantes" target="_blank" rel="noopener">Registrar donante en otra pestaña ↗</Link></p>
          <Campo label="Fecha y hora de recepción (Bolivia)" type="datetime-local" value={fecha} onChange={e => setFecha(e.target.value)} required />
          <div className="registro-autor"><span>Registrada por</span><strong>{autor}</strong><small>Se asocia automáticamente con tu cuenta.</small></div>
          <SelectorConvenio key={donanteId} donanteId={donanteId} valor={convenioId} onChange={setConvenio} fecha={fecha} />
        </div>
      </section>
      <section className="panel-card recepcion-seccion paso-cuerpo" hidden={paso !== 1} ref={el => { secciones.current[1] = el; }}><div className="registro-paso"><span>2</span><div><h2>Productos recibidos</h2><p>Separa los productos por lote, vencimiento y condiciones de conservación.</p></div></div>
        {lotes.map((id, i) => <fieldset className="lote-editor" key={id}><legend>Lote {i + 1}</legend>
          <div className="registro-grid">
            <Campo label="Producto" name={`producto-${id}`} required maxLength={160} placeholder="Ej.: arroz de 1 kg" />
            <label className="registro-campo"><span>Categoría *</span><select name={`categoria-${id}`} defaultValue="no perecedero" required>{CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
            <Campo label="Cantidad recibida" name={`cantidad-${id}`} type="number" min={0.001} max={1000000} step={0.001} required placeholder="Ej.: 100" />
            <Campo label="Unidad" name={`unidad-${id}`} required maxLength={40} placeholder="Ej.: bolsa, caja, kg" hint="Se mantendrá esta unidad en todo el recorrido del lote." />
            <label className="registro-campo"><span>Zona de almacenamiento *</span><select name={`zona-${id}`} defaultValue="Z1" required>{Object.entries(ZONAS_RECEPCION).map(([z, nombre]) => <option key={z} value={z}>{z} · {nombre}</option>)}</select></label>
            <label className="registro-campo"><span>Conservación *</span><select name={`conservacion-${id}`} defaultValue="ambiente" required><option value="ambiente">Ambiente</option><option value="refrigerado">Refrigerado</option></select></label>
            <Campo label="Fecha de vencimiento (si consta)" name={`fechaVencimiento-${id}`} type="date" hint="Si ya venció, se registrará como vencido y no estará disponible para repartir." />
            <Campo label="Peso total del lote en kg (opcional)" name={`pesoKg-${id}`} type="number" min={0.001} max={1000000} step={0.001} hint="Peso medido de todo el lote; no es el peso de cada unidad." />
            <Campo label="Marca (opcional)" name={`marca-${id}`} maxLength={100} />
            <Campo label="Código de lote del fabricante (opcional)" name={`codigoLote-${id}`} maxLength={100} />
          </div>
          {lotes.length > 1 && <button className="record-link quitar-lote" type="button" onClick={() => setLotes(ls => ls.filter(l => l !== id))}>Quitar lote {i + 1}</button>}
        </fieldset>)}
        <button className="button button-secondary" type="button" disabled={lotes.length >= 30} onClick={() => { const id = siguiente.current++; setLotes(ls => [...ls, id]); }}>＋ Añadir otro lote</button>
        <p className="registro-ayuda">Hasta 30 lotes por recepción. Las cantidades se registran por unidad; el peso total solo se calcula si todos los lotes tienen peso medido.</p>
      </section>
      <section className="panel-card recepcion-seccion paso-cuerpo" hidden={paso !== 2} ref={el => { secciones.current[2] = el; }}><div className="registro-paso"><span>3</span><div><h2>Confirmar recepción</h2><p>Revisa los datos antes de incorporar estos alimentos al inventario.</p></div></div>
        <Area label="Observaciones (opcional)" name="observaciones" />
        <div className="operation-notice"><strong>Estado inicial: por documentar</strong><p>Los lotes ingresan al inventario al guardar. Administración verá el expediente pendiente; las fotografías y su revisión se habilitarán en la etapa de evidencias.</p></div>
        <label className="registro-check"><input type="checkbox" required={ultimo} />Confirmo que estos productos ya fueron recibidos y que revisé cantidades, unidades y ubicación.</label>
      </section>
    </fieldset>
    <aside className="resumen-lateral" aria-label="Resumen de la recepción">
      <h3>Resumen</h3>
      <dl><div><dt>Donante</dt><dd className={donanteId ? "resumen-ok" : "resumen-falta"}>{donanteId ? nombreDonante || "Seleccionado" : "Falta elegirlo"}</dd></div>
        <div><dt>Fecha</dt><dd>{fecha ? fecha.replace("T", " · ") : "Pendiente"}</dd></div>
        <div><dt>Convenio</dt><dd>{convenioId ? "Asociado" : "Donación ocasional"}</dd></div>
        <div><dt>Lotes</dt><dd>{lotes.length}</dd></div></dl>
      {resumen.some(r => r.producto) && <ul className="resumen-lotes">{resumen.filter(r => r.producto).map(r =>
        <li key={r.id}><strong>{r.producto}</strong><span>{r.cantidad || "—"} {r.unidad}</span></li>)}</ul>}
      {conVence > 0 && <p className="resumen-nota">{conVence} {conVence === 1 ? "lote tiene" : "lotes tienen"} fecha de vencimiento: se ordenarán por FEFO.</p>}
    </aside></div>
    {(aviso || error) && <p className="form-error" role="alert">{aviso || error}</p>}
    {incierto && <p role="status">Se conserva el envío original. El reintento comprobará la misma recepción sin duplicar sus lotes.</p>}
    <div className="registro-acciones recepcion-acciones">{paso > 0 ? <button type="button" className="button button-secondary" onClick={() => setPaso(p => p - 1)} disabled={pendiente}>Atrás</button>
      : <Link href="/donaciones" className="clear-filters">Volver a donaciones</Link>}
      <button className="button" type="submit" disabled={pendiente || guardada}>{guardada ? "Recepción guardada…" : pendiente ? "Registrando…" : incierto ? "Reintentar recepción" :
        ultimo ? "Confirmar y registrar recepción" : `Siguiente: ${PASOS[paso + 1]}`}</button></div>
  </form>;
}
