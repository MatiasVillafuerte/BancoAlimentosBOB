"use client";
/** Encabezado de un formulario por pasos: barra de avance y pasos numerados (son una secuencia real). */
export function Pasos({ pasos, actual, irA }: { pasos: string[]; actual: number; irA?: (i: number) => void }) {
  const avance = Math.round((actual / Math.max(pasos.length - 1, 1)) * 100);
  return <div className="pasos">
    <div className="pasos-barra" aria-hidden="true"><span style={{ width: `${avance}%` }} /></div>
    <ol>{pasos.map((p, i) => <li key={p} className={i < actual ? "hecho" : i === actual ? "actual" : ""} aria-current={i === actual ? "step" : undefined}>
      <button type="button" onClick={() => irA?.(i)} disabled={!irA || i > actual}><span className="pasos-numero">{i < actual ? "✓" : i + 1}</span>{p}</button>
    </li>)}</ol>
    <p className="sr-only" aria-live="polite">Paso {actual + 1} de {pasos.length}: {pasos[actual]}</p>
  </div>;
}
/** Valida los campos visibles del paso; muestra el mensaje nativo del primero que falle. */
export function pasoValido(contenedor: HTMLElement | null) {
  if (!contenedor) return true;
  for (const campo of contenedor.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) {
    if (!campo.disabled && !campo.checkValidity()) { campo.reportValidity(); return false; }
  }
  return true;
}
