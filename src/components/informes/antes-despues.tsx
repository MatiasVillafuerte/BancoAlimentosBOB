"use client";
import { useState } from "react";

// «Antes → después» (video 5): la misma pregunta del objetivo 4 resuelta con la carpeta compartida
// y con la plataforma. Los pasos de la carpeta salen de las planillas que genera
// scripts/preparar-evaluacion.ts; los tiempos no se inventan: se muestran cuando el equipo los mida.

const CARPETA = [
  { archivo: "06_lineas_de_entrega.csv", accion: "Filtrar la entrega y anotar sus lotes" },
  { archivo: "04_lotes.csv", accion: "Buscar cada lote y su recepción" },
  { archivo: "03_recepciones.csv", accion: "Buscar la recepción: donante y convenio" },
  { archivo: "02_convenios.csv", accion: "Buscar el convenio y su versión" },
  { archivo: "convenios/…pdf", accion: "Abrir el PDF firmado" }
];
const PLATAFORMA = ["Donante", "Bodega", "Transporte", "Organización"];

export function AntesDespues({ codigo, tiempos }: { codigo: string; tiempos?: { carpeta: string; plataforma: string } | null }) {
  const [corte, setCorte] = useState(50);
  return <section className="panel-card antes-despues" aria-labelledby="antes-despues-titulo">
    <div className="section-head"><div><span className="eyebrow text-red">Objetivo 4</span>
      <h2 id="antes-despues-titulo">Antes y después: ¿de dónde vino lo entregado en <span className="codigo">{codigo}</span>?</h2>
      <p className="section-sub"><span className="ad-pista">Mueve la barra para comparar la carpeta compartida con la plataforma. </span>Son los mismos datos, generados desde Atlas.</p></div></div>
    <div className="ad-marco" style={{ "--corte": `${corte}%` } as React.CSSProperties}>
      <div className="ad-capa ad-antes" aria-hidden={corte <= 2}>
        <span className="ad-etiqueta">Antes · carpeta compartida</span>
        <ol className="ad-pasos">{CARPETA.map((p, i) => <li key={p.archivo} style={{ "--i": i } as React.CSSProperties}>
          <span className="ad-hoja" aria-hidden="true" /><span><strong className="codigo">{p.archivo}</strong><small>{p.accion}</small></span></li>)}</ol>
        <p className="ad-pie"><strong>4 planillas y 1 PDF</strong> · se cruzan a mano, lote por lote</p>
      </div>
      <div className="ad-capa ad-despues" aria-hidden={corte >= 98}>
        <span className="ad-etiqueta">Después · plataforma</span>
        <p className="ad-busqueda"><span className="ad-lupa" aria-hidden="true">⌕</span><span className="codigo">{codigo.toLowerCase().replace(/^ent-\d{4}-0*/, "ent ")}</span><span className="ad-enter" aria-hidden="true">↵</span></p>
        <ol className="ad-seguimiento">{PLATAFORMA.map((p, i) => <li key={p}><span className="seguimiento-n">0{i + 1}</span><strong>{p}</strong></li>)}</ol>
        <p className="ad-pie"><strong>1 búsqueda y 1 pantalla</strong> · una sola consulta con $lookup une todo</p>
      </div>
      <div className="ad-divisor" aria-hidden="true"><span>⇆</span></div>
      <input className="ad-rango" type="range" min={0} max={100} value={corte} onChange={e => setCorte(Number(e.target.value))}
        aria-label="Comparar: a la izquierda la carpeta compartida, a la derecha la plataforma" aria-valuetext={`${corte} % carpeta compartida`} />
    </div>
    <dl className="ad-tiempos"><div><dt>Tiempo con carpetas</dt><dd>{tiempos?.carpeta || "Por medir"}</dd></div>
      <div><dt>Tiempo con la plataforma</dt><dd>{tiempos?.plataforma || "Por medir"}</dd></div>
      <div><dt>Cómo se mide</dt><dd className="ad-nota">Con cronómetro, los seis casos de docs/15-evaluacion-objetivo-4.md</dd></div></dl>
  </section>;
}
