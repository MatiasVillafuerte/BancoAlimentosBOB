"use client";
import { useState, type KeyboardEvent } from "react";
import { Icono } from "./iconos";

export function PasswordField({ id, label, value, onChange, autoComplete, minLength = 1, disabled = false, error = "", onBlur, conIcono = false }: {
  id: string; label: string; value: string; onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password"; minLength?: number; disabled?: boolean;
  error?: string; onBlur?: () => void; conIcono?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const revisarMayusculas = (e: KeyboardEvent<HTMLInputElement>) => setMayusculas(e.getModifierState("CapsLock"));
  return <div className={"field" + (error ? " field-error" : "")}>
    <label htmlFor={id}>{label}</label>
    <div className={"password-wrap" + (conIcono ? " campo-con-icono" : "")}>
      {conIcono && <span className="campo-icono"><Icono nombre="candado" tamano={18} /></span>}
      <input id={id} name={id} type={visible ? "text" : "password"} required minLength={minLength}
        maxLength={128} autoComplete={autoComplete} value={value} disabled={disabled}
        aria-invalid={error ? true : undefined} aria-describedby={error ? id + "-error" : undefined}
        onKeyUp={revisarMayusculas} onKeyDown={revisarMayusculas} onBlur={() => { setMayusculas(false); onBlur?.(); }}
        onChange={e => onChange(e.target.value)} />
      <button className="reveal" type="button" disabled={disabled} aria-controls={id}
        aria-label={(visible ? "Ocultar " : "Mostrar ") + label.toLowerCase()} title={visible ? "Ocultar" : "Mostrar"}
        aria-pressed={visible} onClick={() => setVisible(!visible)}><Icono nombre={visible ? "ojoCerrado" : "ojo"} tamano={20} /></button>
    </div>
    {mayusculas && !error && <p className="campo-aviso"><Icono nombre="aviso" tamano={14} /> Bloq Mayús está activado.</p>}
    {error && <p className="campo-error" id={id + "-error"}>{error}</p>}
  </div>;
}
