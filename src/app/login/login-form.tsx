"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PasswordField } from "@/components/password-field";
import { Icono } from "@/components/iconos";

const formatoCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function errorCorreo(valor: string) {
  const correo = valor.trim();
  if (!correo) return "Escribe tu correo electrónico.";
  if (!formatoCorreo.test(correo)) return "El correo debe tener la forma nombre@dominio.com.";
  return "";
}
function errorClave(valor: string) {
  return valor ? "" : "Escribe tu contraseña.";
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tocado, setTocado] = useState({ email: false, password: false });
  const [error, setError] = useState("");
  const [estado, setEstado] = useState<"listo" | "enviando" | "aceptado">("listo");
  const [intento, setIntento] = useState(0);
  const [desafio, setDesafio] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const pendiente = estado !== "listo";
  const fallaCorreo = tocado.email ? errorCorreo(email) : "";
  const fallaClave = tocado.password && estado === "listo" ? errorClave(password) : "";
  const correoValido = !errorCorreo(email);

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;
    setTocado({ email: true, password: true });
    if (errorCorreo(email) || errorClave(password)) { setIntento(n => n + 1); return; }
    setEstado("enviando"); setError("");
    try {
      const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "No pudimos iniciar sesión."); setIntento(n => n + 1); setEstado("listo"); return; }
      if (data.dosPasos) { setDesafio(data.desafio); setPassword(""); setEstado("listo"); return; }
      setEstado("aceptado");
      setTimeout(() => { router.replace("/panel"); router.refresh(); }, 650);
    } catch {
      setError("No pudimos conectar con el sistema. Comprueba que la aplicación esté encendida e inténtalo nuevamente.");
      setIntento(n => n + 1); setEstado("listo");
    }
  }

  // Segundo paso: el código de la app autenticadora.
  async function verificar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;
    if (!/^\d{6}$/.test(codigo.replace(/\s/g, ""))) { setError("Escribe los 6 dígitos que muestra tu app autenticadora."); setIntento(n => n + 1); return; }
    setEstado("enviando"); setError("");
    try {
      const res = await fetch("/api/login/codigo", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ desafio, codigo }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "El código no es válido."); setCodigo(""); setIntento(n => n + 1); setEstado("listo"); return; }
      setEstado("aceptado");
      setTimeout(() => { router.replace("/panel"); router.refresh(); }, 650);
    } catch {
      setError("No pudimos conectar con el sistema. Inténtalo nuevamente."); setIntento(n => n + 1); setEstado("listo");
    }
  }

  if (desafio) return <form onSubmit={verificar} aria-busy={pendiente} noValidate key={"c" + intento} className={intento > 0 && estado === "listo" && error ? "form-sacudir" : undefined}>
    <p className="form-help" style={{ marginTop: 0 }}>Contraseña correcta. Abre tu app autenticadora y escribe el código de <strong>BAB Cochabamba</strong> para {email.trim()}.</p>
    <div className="field"><label htmlFor="codigo">Código de verificación</label>
      <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" autoFocus
        value={codigo} disabled={pendiente} onChange={e => setCodigo(e.target.value.replace(/[^\d ]/g, ""))} /></div>
    {error && <p className="form-error" role="alert"><Icono nombre="aviso" tamano={16} /> {error}</p>}
    <button className={"button button-full boton-acceso" + (estado === "aceptado" ? " aceptado" : "")} type="submit" disabled={pendiente}>
      {estado === "enviando" ? <><span className="spinner" aria-hidden="true" /> Verificando…</> :
        estado === "aceptado" ? <><Icono nombre="check" tamano={18} /> Acceso concedido</> :
        <>Verificar código <Icono nombre="derecha" tamano={18} /></>}
    </button>
    <p className="form-help"><button type="button" className="enlace-boton" disabled={pendiente} onClick={() => { setDesafio(null); setCodigo(""); setError(""); }}>Volver a ingresar con otra cuenta</button></p>
  </form>;

  return <form onSubmit={enviar} aria-busy={pendiente} noValidate key={intento} className={intento > 0 && estado === "listo" ? "form-sacudir" : undefined}>
    <div className={"field" + (fallaCorreo ? " field-error" : "")}><label htmlFor="email">Correo electrónico</label>
      <div className="campo-con-icono">
        <span className="campo-icono"><Icono nombre="correo" tamano={18} /></span>
        <input id="email" name="email" type="email" required maxLength={254} autoComplete="username" inputMode="email"
          placeholder="tu.correo@ejemplo.com" value={email} disabled={pendiente} autoFocus={intento === 0}
          aria-invalid={fallaCorreo ? true : undefined} aria-describedby={fallaCorreo ? "email-error" : undefined}
          onBlur={() => setTocado(t => ({ ...t, email: true }))} onChange={e => setEmail(e.target.value)} />
        {correoValido && <span className="campo-ok" aria-hidden="true"><Icono nombre="check" tamano={16} /></span>}
      </div>
      {fallaCorreo && <p className="campo-error" id="email-error">{fallaCorreo}</p>}
    </div>
    <PasswordField id="password" label="Contraseña" value={password} onChange={setPassword} conIcono
      autoComplete="current-password" disabled={pendiente} error={fallaClave}
      onBlur={() => setTocado(t => ({ ...t, password: true }))} />
    {error && <p className="form-error" role="alert"><Icono nombre="aviso" tamano={16} /> {error}</p>}
    <button className={"button button-full boton-acceso" + (estado === "aceptado" ? " aceptado" : "")} type="submit" disabled={pendiente}>
      {estado === "enviando" ? <><span className="spinner" aria-hidden="true" /> Verificando…</> :
        estado === "aceptado" ? <><Icono nombre="check" tamano={18} /> Acceso concedido</> :
        <>Ingresar al sistema <Icono nombre="derecha" tamano={18} /></>}
    </button>
    <p className="form-help">¿Olvidaste tu contraseña? Pide a coordinación o administración que la restablezca.</p>
    <div className="login-separador"><span>¿Aún no tienes cuenta?</span></div>
    <Link className="button button-secondary button-full" href="/registro">Crear una solicitud de registro</Link>
  </form>;
}
