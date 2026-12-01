"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Configuracion = { secreto: string; enlace: string };

// Agrupa la clave de 4 en 4 para copiarla a mano en la app sin equivocarse.
const agrupar = (clave: string) => clave.match(/.{1,4}/g)?.join(" ") ?? clave;

export function DosPasos({ activo }: { activo: boolean }) {
  const router = useRouter();
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [pendiente, setPendiente] = useState(false);

  async function llamar(cuerpo: object) {
    setPendiente(true); setError(""); setMensaje("");
    try {
      const res = await fetch("/api/cuenta/dos-pasos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "No pudimos completar la acción."); return null; }
      return data;
    } catch { setError("No pudimos conectar con el sistema. Inténtalo nuevamente."); return null; }
    finally { setPendiente(false); }
  }

  async function iniciar() {
    const data = await llamar({ accion: "iniciar" });
    if (data) { setConfig(data); setCodigo(""); }
  }
  async function enviar(event: FormEvent<HTMLFormElement>, accion: "confirmar" | "desactivar") {
    event.preventDefault();
    if (!/^\d{6}$/.test(codigo.replace(/\s/g, ""))) { setError("Escribe los 6 dígitos que muestra tu app autenticadora."); return; }
    const data = await llamar({ accion, codigo });
    if (!data) return;
    setConfig(null); setCodigo("");
    setMensaje(accion === "confirmar" ? "Verificación en dos pasos activada. Desde tu próximo ingreso se pedirá el código." : "Verificación en dos pasos desactivada.");
    router.refresh();
  }

  const campoCodigo = <div className="field"><label htmlFor="codigo-2fa">Código de 6 dígitos</label>
    <input id="codigo-2fa" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" value={codigo}
      disabled={pendiente} onChange={e => setCodigo(e.target.value.replace(/[^\d ]/g, ""))} /></div>;

  if (activo) return <div className="account-form">
    <p><span className="active-tag">Activada</span> Al ingresar se pide tu contraseña y un código de tu app autenticadora.</p>
    <form onSubmit={e => enviar(e, "desactivar")} className="account-form">
      {campoCodigo}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-secondary" disabled={pendiente} type="submit">{pendiente ? "Comprobando…" : "Desactivar con este código"}</button>
    </form>
    {mensaje && <p className="form-success" role="status">{mensaje}</p>}
  </div>;

  if (!config) return <div className="account-form">
    <p>Protege tu cuenta con un segundo paso: además de la contraseña, un código que cambia cada 30 segundos en tu teléfono.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {mensaje && <p className="form-success" role="status">{mensaje}</p>}
    <button className="button" type="button" disabled={pendiente} onClick={iniciar}>{pendiente ? "Preparando…" : "Activar verificación en dos pasos"}</button>
  </div>;

  return <form className="account-form" onSubmit={e => enviar(e, "confirmar")}>
    <ol className="pasos-2fa">
      <li>Instala <strong>Google Authenticator</strong> o <strong>Microsoft Authenticator</strong> en tu teléfono.</li>
      <li>Elige <strong>Agregar cuenta › Introducir clave de configuración</strong>. Nombre: <strong>BAB Cochabamba</strong>. Tipo: <strong>basada en el tiempo</strong>.</li>
      <li>Escribe esta clave:<code className="clave-2fa">{agrupar(config.secreto)}</code></li>
      <li>Escribe aquí el código que aparece en la app.</li>
    </ol>
    {campoCodigo}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="fila-botones"><button className="button" disabled={pendiente} type="submit">{pendiente ? "Comprobando…" : "Confirmar y activar"}</button>
      <button className="button button-secondary" type="button" disabled={pendiente} onClick={() => { setConfig(null); setError(""); }}>Cancelar</button></div>
  </form>;
}
