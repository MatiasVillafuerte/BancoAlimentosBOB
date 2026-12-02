"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { PasswordField } from "@/components/password-field";
import { Icono, type NombreIcono } from "@/components/iconos";

type Tipo = "voluntario" | "donante" | "organizacion";
const OPCIONES: { tipo: Tipo; titulo: string; texto: string; icono: NombreIcono }[] = [
  { tipo: "voluntario", titulo: "Quiero ser voluntario", texto: "Ayudo a recibir y entregar alimentos.", icono: "usuarios" },
  { tipo: "donante", titulo: "Quiero donar alimentos", texto: "Soy persona, empresa, mercado o productor.", icono: "donaciones" },
  { tipo: "organizacion", titulo: "Represento una organización", texto: "Comedor, asilo u hogar que recibe alimentos.", icono: "organizaciones" }
];
const TIPOS_DONANTE: [string, string][] = [["persona", "Persona"], ["empresa", "Empresa"], ["mercado", "Mercado"], ["productor", "Productor"]];
const TIPOS_ORGANIZACION: [string, string][] = ["Comedor", "Asilo", "Hogar de niños", "Guardería", "Otra"].map(t => [t, t]);
const PASOS = ["Tipo", "Tus datos", "Contacto"];
const CHISPAS = ["#c02126", "#e8952a", "#1f8a5b", "#f2c14e", "#c02126", "#e8952a", "#1f8a5b", "#f2c14e", "#c02126", "#1f8a5b"];

function Entrada({ id, label, valor, cambiar, opcional, ...resto }: {
  id: string; label: string; valor: string; cambiar: (v: string) => void; opcional?: boolean;
  type?: string; required?: boolean; autoComplete?: string; maxLength?: number; inputMode?: "numeric" | "tel" | "email"; min?: number; max?: number; autoFocus?: boolean;
}) {
  return <div className="field"><label htmlFor={id}>{label}{opcional && <span className="rg-opcional"> · opcional</span>}</label>
    <input id={id} name={id} value={valor} onChange={e => cambiar(e.target.value)} required={!opcional} maxLength={resto.maxLength ?? 160} {...resto} /></div>;
}
function Chips({ etiqueta, opciones, valor, cambiar }: { etiqueta: string; opciones: [string, string][]; valor: string; cambiar: (v: string) => void }) {
  return <div className="field"><span className="rg-etiqueta" id={"chips-" + etiqueta}>{etiqueta}</span>
    <div className="rg-chips" role="radiogroup" aria-labelledby={"chips-" + etiqueta}>
      {opciones.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={valor === v} className={"rg-chip" + (valor === v ? " activa" : "")} onClick={() => cambiar(v)}>{t}</button>)}
    </div></div>;
}

export function RegistroForm() {
  const [paso, setPaso] = useState(0);
  const [sentido, setSentido] = useState<"adelante" | "atras">("adelante");
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [d, setD] = useState<Record<string, string>>({ tipoDonante: "persona", tipoOrganizacion: "Comedor" });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const poner = (k: string) => (v: string) => setD(antes => ({ ...antes, [k]: v }));
  const ir = (n: number) => { setSentido(n > paso ? "adelante" : "atras"); setPaso(n); setError(""); };

  function elegir(t: Tipo) {
    setTipo(t);
    setTimeout(() => ir(1), 260); // deja ver la tarjeta elegida antes de avanzar
  }
  function siguiente(e: FormEvent) {
    e.preventDefault();
    if (paso === 1) ir(2); else enviar();
  }
  async function enviar() {
    if (!tipo || enviando) return;
    const datos: Record<string, unknown> = { tipo, nombre: d.nombre?.trim(), telefono: d.telefono?.trim(), email: d.email?.trim(), sitioWeb: d.sitioWeb || "" };
    if (tipo === "voluntario") Object.assign(datos, { password: d.password, nota: d.nota?.trim() });
    if (tipo === "donante") Object.assign(datos, { tipoDonante: d.tipoDonante, contacto: d.contacto?.trim(), nit: d.nit?.trim(), direccion: d.direccion?.trim() });
    if (tipo === "organizacion") Object.assign(datos, { tipoOrganizacion: d.tipoOrganizacion, contacto: d.contacto?.trim(), direccion: d.direccion?.trim(), zona: d.zona?.trim(), personas: Number(d.personas) });
    setEnviando(true); setError("");
    try {
      const res = await fetch("/api/registro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
      const data = await res.json();
      if (!res.ok) setError(data.error || "No pudimos enviar la solicitud.");
      else { setSentido("adelante"); setPaso(3); }
    } catch { setError("No pudimos conectar con el sistema. Inténtalo nuevamente."); }
    setEnviando(false);
  }

  if (paso === 3) return <div className="rg-paso adelante rg-listo" role="status">
    <div className="rg-exito" aria-hidden="true">
      {CHISPAS.map((c, i) => <span key={i} className="rg-chispa" style={{ "--a": `${i * 36}deg`, "--c": c } as React.CSSProperties} />)}
      <span className="rg-onda" /><span className="rg-onda dos" />
      <svg viewBox="0 0 52 52" width="84" height="84"><circle className="rg-circulo" cx="26" cy="26" r="23" fill="none" /><path className="rg-tilde" d="M15 27l8 8 14-16" fill="none" /></svg>
    </div>
    <h2>¡Solicitud enviada!</h2>
    <p>{tipo === "voluntario" ? "Cuando el equipo la apruebe podrás ingresar con tu correo y la contraseña que elegiste." : "El equipo del Banco de Alimentos revisará tus datos y se comunicará contigo."}</p>
    <Link className="button button-full" href="/login">Ir al inicio de sesión <Icono nombre="derecha" tamano={18} /></Link>
  </div>;

  const titulos = [
    ["Súmate", "¿Cómo quieres participar?"],
    ["Paso 2 de 3", tipo === "voluntario" ? "Cuéntanos quién eres" : tipo === "donante" ? "¿Quién va a donar?" : "Sobre tu organización"],
    ["Paso 3 de 3", tipo === "voluntario" ? "Contacto y acceso" : "¿Cómo te contactamos?"]
  ][paso];

  return <>
    <div className="rg-progreso" aria-label={`Paso ${paso + 1} de 3`}>
      <div className="rg-barra"><span style={{ width: `${(paso / (PASOS.length - 1)) * 100}%` }} /></div>
      <ol>{PASOS.map((nombre, i) => <li key={nombre} className={i < paso ? "hecho" : i === paso ? "actual" : ""}>
        <span>{i < paso ? <Icono nombre="check" tamano={12} /> : i + 1}</span>{nombre}</li>)}</ol>
    </div>
    <span className="eyebrow text-red">{titulos[0]}</span>
    <h2 className="rg-titulo">{titulos[1]}</h2>

    <div key={paso} className={"rg-paso " + sentido}>
      {paso === 0 && <div className="registro-opciones" role="radiogroup" aria-label="Tipo de solicitud">
        {OPCIONES.map((o, i) => <button key={o.tipo} type="button" role="radio" aria-checked={tipo === o.tipo} style={{ "--i": i } as React.CSSProperties}
          className={"registro-opcion" + (tipo === o.tipo ? " activa" : "")} onClick={() => elegir(o.tipo)}>
          <span className="registro-opcion-icono"><Icono nombre={o.icono} tamano={22} /></span>
          <span className="registro-opcion-texto"><strong>{o.titulo}</strong><span>{o.texto}</span></span>
          <span className="registro-opcion-check"><Icono nombre="check" tamano={14} /></span>
        </button>)}
      </div>}

      {paso === 1 && tipo && <form onSubmit={siguiente}>
        {tipo === "donante" && <Chips etiqueta="Tipo de donante" opciones={TIPOS_DONANTE} valor={d.tipoDonante} cambiar={poner("tipoDonante")} />}
        {tipo === "organizacion" && <Chips etiqueta="Tipo de organización" opciones={TIPOS_ORGANIZACION} valor={d.tipoOrganizacion} cambiar={poner("tipoOrganizacion")} />}
        <Entrada id="nombre" label={tipo === "voluntario" ? "Tu nombre completo" : tipo === "donante" ? "Nombre de la persona o empresa" : "Nombre de la organización"}
          valor={d.nombre || ""} cambiar={poner("nombre")} autoComplete="name" autoFocus />
        {tipo === "donante" && <Entrada id="contacto" label="Persona de contacto" valor={d.contacto || ""} cambiar={poner("contacto")} opcional />}
        {tipo === "organizacion" && <Entrada id="contacto" label="Nombre del responsable" valor={d.contacto || ""} cambiar={poner("contacto")} />}
        {tipo === "voluntario" && <Entrada id="telefono" label="Teléfono" valor={d.telefono || ""} cambiar={poner("telefono")} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} />}
        <div className="rg-acciones"><button type="button" className="button button-secondary" onClick={() => ir(0)}>Atrás</button>
          <button className="button" type="submit">Continuar <Icono nombre="derecha" tamano={18} /></button></div>
      </form>}

      {paso === 2 && tipo && <form onSubmit={siguiente}>
        {tipo !== "voluntario" && <Entrada id="telefono" label="Teléfono" valor={d.telefono || ""} cambiar={poner("telefono")} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} autoFocus />}
        <Entrada id="email" label="Correo electrónico" valor={d.email || ""} cambiar={poner("email")} type="email" inputMode="email" autoComplete="email" maxLength={254} autoFocus={tipo === "voluntario"} />
        {tipo === "voluntario" && <>
          <PasswordField id="password" label="Elige una contraseña" value={d.password || ""} onChange={poner("password")} autoComplete="new-password" minLength={8} />
          <p className="rg-ayuda">De 8 a 128 caracteres, con una letra, un número y un símbolo.</p>
          <Entrada id="nota" label="¿Cuándo puedes ayudar?" valor={d.nota || ""} cambiar={poner("nota")} opcional maxLength={300} /></>}
        {tipo === "donante" && <>
          <Entrada id="direccion" label="Dirección" valor={d.direccion || ""} cambiar={poner("direccion")} opcional maxLength={300} />
          <Entrada id="nit" label="NIT" valor={d.nit || ""} cambiar={poner("nit")} opcional maxLength={40} /></>}
        {tipo === "organizacion" && <>
          <Entrada id="direccion" label="Dirección" valor={d.direccion || ""} cambiar={poner("direccion")} maxLength={300} />
          <div className="rg-fila"><Entrada id="zona" label="Barrio o zona" valor={d.zona || ""} cambiar={poner("zona")} maxLength={100} />
            <Entrada id="personas" label="Personas que atienden" valor={d.personas || ""} cambiar={poner("personas")} type="number" inputMode="numeric" min={1} max={100000} /></div></>}
        <div className="registro-trampa" aria-hidden="true"><label htmlFor="sitioWeb">Sitio web</label>
          <input id="sitioWeb" name="sitioWeb" tabIndex={-1} autoComplete="off" value={d.sitioWeb || ""} onChange={e => poner("sitioWeb")(e.target.value)} /></div>
        {error && <p className="form-error rg-error" role="alert"><Icono nombre="aviso" tamano={16} /> {error}</p>}
        <div className="rg-acciones"><button type="button" className="button button-secondary" disabled={enviando} onClick={() => ir(1)}>Atrás</button>
          <button className="button" type="submit" disabled={enviando}>{enviando ? <><span className="spinner" aria-hidden="true" /> Enviando…</> : <>Enviar solicitud <Icono nombre="check" tamano={18} /></>}</button></div>
      </form>}
    </div>
  </>;
}
