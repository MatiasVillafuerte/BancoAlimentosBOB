import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth/http";
import { Brand } from "@/components/brand";
import { Icono } from "@/components/iconos";
import { RegistroForm } from "./registro-form";
export const metadata = { title: "Registrarse" };

const pasos = [
  { icono: "documento", titulo: "Envías tu solicitud", texto: "Son tres pasos cortos, sin papeles." },
  { icono: "revisar", titulo: "El equipo la revisa", texto: "Coordinación confirma tus datos." },
  { icono: "check", titulo: "Empiezas a participar", texto: "Te avisamos y ya puedes colaborar." }
] as const;

export default async function Registro() {
  if (await usuarioActual()) redirect("/panel");
  return <main className="login-layout registro-layout">
    <section className="login-story" aria-labelledby="story-title">
      <span className="aguayo story-aguayo" aria-hidden="true" />
      <span className="story-rombos" aria-hidden="true" />
      <Brand light />
      <div className="story-copy">
        <h1 id="story-title">Súmate a quienes<br />alimentan Cochabamba.</h1>
        <p>Voluntarios, donantes y organizaciones: cada persona que se suma hace que lleguen más alimentos a quien los necesita.</p>
        <ol className="recorrido">
          {pasos.map((paso, i) => <li key={paso.titulo} style={{ "--i": i } as React.CSSProperties}><span className="recorrido-icono"><Icono nombre={paso.icono} /></span>
            <div><strong>{paso.titulo}</strong><p>{paso.texto}</p></div></li>)}
        </ol>
      </div>
      <p className="story-footer">Banco de Alimentos de Bolivia · Cochabamba</p>
    </section>
    <section className="login-access" aria-label="Formulario de registro">
      <div className="login-form-container registro-contenedor">
        <RegistroForm />
        <p className="form-help">¿Ya tienes cuenta? <Link href="/login">Ingresa aquí</Link></p>
      </div>
    </section>
  </main>;
}
