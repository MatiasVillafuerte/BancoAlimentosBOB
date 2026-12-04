"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { FichaOperacion } from "@/lib/operaciones/modelo";
import { Area, Campo, dato, opcional, useGuardar } from "../registros/campos";
import { ETIQUETAS_TRANSPORTE, PLACA_BOLIVIA, TIPOS_TRANSPORTE } from "@/lib/inventario/modelo";
import { Pasos, pasoValido } from "../pasos";
import { PadFirma } from "./pad-firma";

const PASOS_CONFIRMAR = ["Entrega", "Productos", "Transporte", "Firma"];
const MOTORIZADOS = ["camioneta", "auto", "moto", "camion"];

function FormularioAccion({ ficha, accion, ahora, cerrar }: { ficha: FichaOperacion; accion: "confirmar" | "cancelar"; ahora: string; cerrar: () => void }) {
  const router = useRouter(), { guardar, pendiente, error, incierto } = useGuardar();
  const [guardada, setGuardada] = useState(false), [paso, setPaso] = useState(0);
  const [tipo, setTipo] = useState("camioneta"), [placa, setPlaca] = useState(""), [firma, setFirma] = useState("");
  const [recibe, setRecibe] = useState(""), [aviso, setAviso] = useState("");
  const pasos = useRef<(HTMLDivElement | null)[]>([]);
  const motorizado = MOTORIZADOS.includes(tipo), placaOk = !placa || PLACA_BOLIVIA.test(placa);
  function siguiente() { setAviso(""); if (pasoValido(pasos.current[paso])) setPaso(p => Math.min(p + 1, PASOS_CONFIRMAR.length - 1)); }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    if (accion === "confirmar") {
      if (paso < PASOS_CONFIRMAR.length - 1) { siguiente(); return; }
      if (!firma) { setAviso("Falta la firma de quien recibe."); return; }
    }
    const datos = accion === "cancelar" ? { versionDatos: ficha.versionDatos, motivo: dato(f, "motivo") } : {
      versionDatos: ficha.versionDatos, fechaEntrega: dato(f, "fecha"), recibidoPor: dato(f, "recibidoPor"), lugar: dato(f, "lugar"),
      beneficiariosAtendidos: Number(dato(f, "beneficiarios")), observaciones: dato(f, "observaciones"),
      transporte: { tipo, ...(placa ? { placa } : {}), ...(opcional(f, "conductor") ? { conductor: dato(f, "conductor") } : {}) },
      firma: { imagen: firma, firmante: dato(f, "firmante") },
      items: ficha.lineasEntrega.map(i => ({
        loteId: i.loteId, cantidad: Number(dato(f, `cantidad-${i.loteId}`)), pesoKg: opcional(f, `peso-${i.loteId}`) ? Number(dato(f, `peso-${i.loteId}`)) : undefined }))
    };
    const res = await guardar(`/api/entregas/${ficha.id}/${accion}`, datos);
    if (res) { setGuardada(true); router.refresh(); }
  }
  const ultimo = paso === PASOS_CONFIRMAR.length - 1;
  return <form onSubmit={enviar} aria-busy={pendiente} noValidate={accion === "confirmar" && !ultimo}><fieldset className="registro-fieldset" disabled={pendiente || incierto || guardada}>
    {accion === "cancelar" ? <><h2>Cancelar antes de la salida</h2><p>Se liberarán las reservas. El expediente quedará cancelado y el saldo físico se conservará.</p><Area label="Motivo de cancelación" name="motivo" required maxLength={1000} /></> : <>
      <h2>Confirmar lo realmente entregado</h2>
      <Pasos pasos={PASOS_CONFIRMAR} actual={paso} irA={i => setPaso(i)} />
      <div className="paso-cuerpo" ref={el => { pasos.current[0] = el; }} hidden={paso !== 0}>
        <p className="record-note">Registra cuándo, dónde y a quién se entregó.</p>
        <div className="registro-grid"><Campo label="Fecha y hora real (Bolivia)" name="fecha" type="datetime-local" defaultValue={ahora} required />
          <Campo label="Recibido por" name="recibidoPor" required maxLength={160} hint="Nombre completo de la persona de la organización." onChange={e => setRecibe(e.currentTarget.value)} />
          <Campo label="Lugar real de entrega" name="lugar" defaultValue={ficha.lugar || ""} required maxLength={300} />
          <Campo label="Atenciones realizadas" name="beneficiarios" type="number" min={0} step={1} max={1000000} required /></div>
      </div>
      <div className="paso-cuerpo" ref={el => { pasos.current[1] = el; }} hidden={paso !== 1}>
        <p className="record-note">Puedes entregar una parte. El resto de la reserva se liberará; si queda un compromiso, programa otra entrega.</p>
        <div className="table-scroll"><table className="operations-table"><thead><tr><th>Producto</th><th>Reservado</th><th>Entregado</th><th>Peso real del total entregado (kg)</th></tr></thead><tbody>
          {ficha.lineasEntrega.map(i => <tr key={i.loteId}><td>{i.lote?.producto}<small>{i.lote?.codigo}</small></td><td>{i.reservada} {i.unidad}</td>
            <td><input className="cantidad-input" aria-label={`Cantidad entregada de ${i.lote?.producto}`} name={`cantidad-${i.loteId}`} type="number" min={0} max={i.reservada || 0} step={0.001} required defaultValue={i.reservada || 0} /></td>
            <td><input className="cantidad-input" aria-label={`Peso entregado de ${i.lote?.producto}`} name={`peso-${i.loteId}`} type="number" min={0.001} max={1000000} step={0.001} placeholder="Opcional" /></td></tr>)}</tbody></table></div>
        <Area label="Observaciones" name="observaciones" defaultValue={ficha.observaciones || ""} />
      </div>
      <div className="paso-cuerpo" ref={el => { pasos.current[2] = el; }} hidden={paso !== 2}>
        <p className="record-note">Si falta algo o surge una duda, el vehículo y quien lo condujo quedan en el expediente.</p>
        <div className="transporte-opciones" role="radiogroup" aria-label="Medio de transporte">
          {TIPOS_TRANSPORTE.map(t => <label key={t} className={`transporte-opcion${tipo === t ? " activa" : ""}`}>
            <input type="radio" name="tipoTransporte" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
            <IconoTransporte tipo={t} /><span>{ETIQUETAS_TRANSPORTE[t]}</span></label>)}
        </div>
        <div className="registro-grid">
          {tipo !== "a_pie" && <label className="registro-campo placa-campo"><span>Placa{motorizado ? <span aria-hidden="true"> *</span> : " (si tiene)"}</span>
            <input name="placa" value={placa} onChange={e => setPlaca(e.currentTarget.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 7))}
              required={motorizado} pattern="[0-9]{3,4}[A-Z]{3}" placeholder="2345ABC" autoComplete="off" inputMode="text"
              aria-invalid={!placaOk} title="3 o 4 números seguidos de 3 letras, por ejemplo 2345ABC" />
            <span className={`placa-bolivia placa-vista${placa ? "" : " vacia"}`} aria-hidden="true">{placa || "0000ABC"}</span>
            <small>{placaOk ? "Formato boliviano: 3 o 4 números y 3 letras." : "Revisa la placa: por ejemplo 2345ABC."}</small></label>}
          <Campo label={motorizado ? "Conductor" : "Persona que llevó los productos"} name="conductor" required={motorizado} maxLength={160} />
        </div>
      </div>
      <div className="paso-cuerpo" ref={el => { pasos.current[3] = el; }} hidden={paso !== 3}>
        <p className="record-note">Pide a quien recibe que firme en el recuadro. La firma queda guardada con una huella que impide alterarla sin que se note.</p>
        <PadFirma onCambio={d => { setFirma(d); if (d) setAviso(""); }} />
        <Campo label="Nombre de quien firma" name="firmante" key={recibe} defaultValue={recibe} required maxLength={160} />
        <div className="operation-notice amber"><strong>La entrega quedará por documentar</strong><p>La confirmación descuenta los productos una vez. Después se suben las fotografías y administración la valida.</p></div>
        <label className="registro-check"><input type="checkbox" required={ultimo} />Confirmo que la entrega ya ocurrió y revisé las cantidades reales.</label>
      </div>
    </>}</fieldset>
    {(aviso || error) && <p className="form-error" role="alert">{aviso || error}</p>}{incierto && <p role="status">Se reintentará exactamente el mismo envío.</p>}
    <div className="registro-acciones"><button type="button" className="button button-secondary" onClick={() => accion === "confirmar" && paso > 0 ? setPaso(p => p - 1) : cerrar()} disabled={pendiente}>
      {accion === "confirmar" && paso > 0 ? "Atrás" : "Cerrar"}</button>
      <button type="submit" className="button" disabled={pendiente || guardada}>{guardada ? "Guardado…" : pendiente ? "Guardando…" : incierto ? "Reintentar" :
        accion === "cancelar" ? "Cancelar entrega y liberar reservas" : ultimo ? "Confirmar salida real" : `Siguiente: ${PASOS_CONFIRMAR[paso + 1]}`}</button></div>
  </form>;
}
function IconoTransporte({ tipo }: { tipo: string }) {
  const d: Record<string, string> = {
    camioneta: "M3 15V9h10l3 3h4v3M6 17a2 2 0 1 0 0-.01M17 17a2 2 0 1 0 0-.01",
    auto: "M4 15v-3l2-4h12l2 4v3M7 17a2 2 0 1 0 0-.01M17 17a2 2 0 1 0 0-.01M6 12h12",
    moto: "M5 17a3 3 0 1 0 0-.01M19 17a3 3 0 1 0 0-.01M8 17l4-6h4l3 6M12 11l-2-3h-2",
    camion: "M2 15V7h12v8M14 10h4l3 3v2M6 17a2 2 0 1 0 0-.01M18 17a2 2 0 1 0 0-.01",
    a_pie: "M12 5a1.5 1.5 0 1 0 0-.01M10 21l2-6 2 3v3M9 11l3-3 3 3 2 1M12 8v7",
    otro: "M12 3l8 4v10l-8 4-8-4V7zM12 11l8-4M12 11v10M12 11L4 7"
  };
  return <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d[tipo]} /></svg>;
}
export function AccionesEntrega({ ficha, gestionar, ahora }: { ficha: FichaOperacion; gestionar: boolean; ahora: string }) {
  const [accion, setAccion] = useState<"confirmar" | "cancelar" | null>(null);
  return <section className="panel-card recepcion-seccion"><div className="acciones-entrega">
    {!ficha.requiereReasignacion && <button className="button" type="button" onClick={() => setAccion("confirmar")}>Confirmar entrega</button>}
    {gestionar && <><Link className="button button-secondary" href={`/entregas/${ficha.id}/programacion`}>Modificar programación</Link>
      <button className="button button-secondary" type="button" onClick={() => setAccion("cancelar")}>Cancelar entrega</button></>}
  </div>{ficha.requiereReasignacion && <p className="form-error">Las reservas se redujeron por un movimiento. Coordinación debe reasignar lotes o ajustar las cantidades previstas antes de confirmar.</p>}
    {accion && <VentanaAccion key={accion} ficha={ficha} accion={accion} ahora={ahora} cerrar={() => setAccion(null)} />}
  </section>;
}

/** Dialog modal (en el celular se muestra como bottom sheet): bloquea el expediente hasta confirmar o cerrar. */
function VentanaAccion({ ficha, accion, ahora, cerrar }: { ficha: FichaOperacion; accion: "confirmar" | "cancelar"; ahora: string; cerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null);
  // Sin limpieza: al desmontarse, el dialog sale del DOM y deja de ser modal (cerrarlo aquí volvería a llamar a onClose).
  useEffect(() => { const d = ventana.current; if (d && !d.open) d.showModal(); }, []);
  const titulo = accion === "confirmar" ? "¿Confirmar la entrega?" : "¿Cancelar la entrega?";
  return <dialog ref={ventana} className="ventana-accion" aria-labelledby="ventana-accion-titulo" onClose={cerrar}>
    <header className="ventana-cabecera"><div><span className="eyebrow text-red">{ficha.codigo}</span><h2 id="ventana-accion-titulo">{titulo}</h2></div>
      <button type="button" className="ventana-cerrar" onClick={cerrar} aria-label="Cerrar">×</button></header>
    <FormularioAccion ficha={ficha} accion={accion} ahora={ahora} cerrar={cerrar} />
  </dialog>;
}
