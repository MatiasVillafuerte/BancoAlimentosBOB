"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { distanciaTotal, metrosEntre, type PuntoRecorrido, type VistaRecorrido } from "@/lib/recorridos/modelo";
import { MapaRecorrido } from "./mapa";

const ENVIO_MS = 20_000, MIN_MS = 10_000, MIN_METROS = 20;
const km = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`;

/** Graba el viaje con el GPS del celular y lo dibuja en el mapa. */
export function ViajeGps({ entregaId, inicial, puedeIniciar }: { entregaId: string; inicial: VistaRecorrido; puedeIniciar: boolean }) {
  const router = useRouter();
  const [vista, setVista] = useState(inicial), [grabando, setGrabando] = useState(false), [aviso, setAviso] = useState("");
  const [locales, setLocales] = useState<PuntoRecorrido[]>([]), [precision, setPrecision] = useState<number | null>(null);
  const cola = useRef<PuntoRecorrido[]>([]), ultimo = useRef<PuntoRecorrido | null>(null), vigia = useRef<number | null>(null);
  const bloqueo = useRef<{ release: () => Promise<void> } | null>(null);
  const enviar = useCallback(async (cuerpo: object) => {
    const res = await fetch(`/api/entregas/${entregaId}/recorrido`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "No se pudo guardar el recorrido.");
    return json;
  }, [entregaId]);
  const vaciarCola = useCallback(async () => {
    if (!cola.current.length) return;
    const lote = cola.current.splice(0, 200);
    try { await enviar({ accion: "puntos", puntos: lote }); setAviso(""); }
    catch (e) { cola.current.unshift(...lote); setAviso(`${e instanceof Error ? e.message : "Sin conexión"} Los puntos se guardan en el celular y se reenviarán.`); }
  }, [enviar]);
  const detener = useCallback(() => {
    if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current);
    vigia.current = null; setGrabando(false); void bloqueo.current?.release().catch(() => {}); bloqueo.current = null;
  }, []);
  useEffect(() => {
    if (!grabando) return;
    const t = setInterval(() => void vaciarCola(), ENVIO_MS);
    return () => clearInterval(t);
  }, [grabando, vaciarCola]);
  useEffect(() => () => { if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current); }, []);
  async function empezar() {
    setAviso("");
    if (!("geolocation" in navigator)) { setAviso("Este navegador no permite usar el GPS."); return; }
    if (!window.isSecureContext) { setAviso("El GPS solo funciona en una conexión segura (https)."); return; }
    try {
      if (vista.estado === "sin_iniciar") await enviar({ accion: "iniciar" });
      setVista(v => ({ ...v, estado: "en_curso", propio: true }));
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      bloqueo.current = await wl?.request("screen").catch(() => null) ?? null;
      vigia.current = navigator.geolocation.watchPosition(pos => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: Math.round(pos.coords.accuracy), t: Math.round(pos.timestamp) };
        setPrecision(p.precision);
        const u = ultimo.current;
        if (u && p.t - u.t < MIN_MS && metrosEntre(u, p) < MIN_METROS) return;
        ultimo.current = p; cola.current.push(p); setLocales(l => [...l, p]);
      }, err => setAviso(err.code === err.PERMISSION_DENIED ? "Permite el acceso a la ubicación para grabar el viaje." : "No se pudo leer el GPS. Sal a un lugar abierto."),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
      setGrabando(true);
    } catch (e) { setAviso(e instanceof Error ? e.message : "No se pudo iniciar el viaje."); }
  }
  async function terminar() {
    detener(); await vaciarCola();
    if (cola.current.length) { setAviso("Quedan puntos sin enviar. Revisa la conexión y vuelve a intentar."); return; }
    try { await enviar({ accion: "finalizar" }); setVista(v => ({ ...v, estado: "finalizado" })); router.refresh(); }
    catch (e) { setAviso(e instanceof Error ? e.message : "No se pudo terminar el viaje."); }
  }
  const puntos = [...vista.puntos, ...locales.filter(p => p.precision <= 150 && !vista.puntos.some(v => v.t === p.t))];
  const metros = distanciaTotal(puntos);
  return <div className="viaje-gps">
    <div className="viaje-estado">
      {grabando ? <span className="viaje-grabando"><i aria-hidden="true" />Grabando el viaje</span>
        : vista.estado === "finalizado" ? <span className="viaje-fin">Viaje terminado</span>
        : vista.estado === "en_curso" ? <span className="viaje-pausa">Viaje iniciado{vista.responsable ? ` por ${vista.responsable}` : ""}</span>
        : <span>Sin grabar</span>}
      <dl><div><dt>Distancia</dt><dd>{km(metros)}</dd></div><div><dt>Puntos</dt><dd>{puntos.length}</dd></div>
        {vista.minutos > 0 && <div><dt>Duración</dt><dd>{vista.minutos} min</dd></div>}
        {grabando && precision !== null && <div><dt>Precisión</dt><dd>± {precision} m</dd></div>}</dl>
    </div>
    <MapaRecorrido puntos={puntos} etiquetaInicio="Bodega" etiquetaFin={vista.estado === "finalizado" ? "Llegada" : "Ahora"} enVivo={grabando} />
    {aviso && <p className="form-error" role="alert">{aviso}</p>}
    <div className="viaje-acciones">
      {!grabando && vista.estado === "sin_iniciar" && puedeIniciar && <button type="button" className="button" onClick={() => void empezar()}>Iniciar viaje y grabar GPS</button>}
      {!grabando && vista.estado === "en_curso" && vista.propio && <button type="button" className="button" onClick={() => void empezar()}>Continuar grabación</button>}
      {vista.estado === "en_curso" && vista.propio && <button type="button" className={`button ${grabando ? "" : "button-secondary"}`} onClick={() => void terminar()}>Terminar viaje</button>}
      {vista.estado !== "finalizado" && <small>Lleva el celular con esta página abierta durante el viaje. Se guarda un punto cada 10–20 segundos; si se corta la señal, se reenvían después.</small>}
    </div>
  </div>;
}
