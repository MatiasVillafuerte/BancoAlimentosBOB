import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth/http";
import { Brand } from "@/components/brand";
import { Icono } from "@/components/iconos";
import { LoginForm } from "./login-form";
import { Escena3D } from "@/components/escena-3d";
export const metadata = { title: "Inicio de sesión" };

const recorrido = [
  { icono: "donaciones", titulo: "Recepción", texto: "Quién donó, qué llegó y en qué estado." },
  { icono: "inventario", titulo: "Lotes en bodega", texto: "Cantidades y vencimientos de cada producto." },
  { icono: "entregas", titulo: "Entrega", texto: "A qué organización llegó cada lote." },
  { icono: "documento", titulo: "Evidencia", texto: "Fotografías y documentos revisados." }
] as const;

const CINTA = ["Recepción", "Lotes en bodega", "Primero vence, primero sale", "Entrega con firma", "Evidencia revisada", "Cochabamba"];

export default async function LoginPage() {
  if (await usuarioActual()) redirect("/panel");
  return <main className="login-layout">
    <section className="login-story" aria-labelledby="story-title">
      <span className="aguayo story-aguayo" aria-hidden="true" />
      <span className="story-rombos" aria-hidden="true" />
      <Brand light />
      <div className="story-copy">
        <h1 id="story-title" className="titulo-partido">{[["Cada", "donación,"], ["con", "su", "respaldo."]].map((linea, l) => <span className="linea" key={l}>{linea.map((p, i) => <span key={p}><span className="palabra" style={{ "--i": l * 2 + i } as React.CSSProperties}>{p}</span>{" "}</span>)}</span>)}</h1>
        <p>La información que acompaña a los alimentos también importa. Aquí queda el recorrido completo de cada donación.</p>
        <ol className="recorrido">
          {recorrido.map((paso, i) => <li key={paso.titulo} style={{ "--i": i } as React.CSSProperties}><span className="recorrido-icono"><Icono nombre={paso.icono} /></span>
            <div><strong>{paso.titulo}</strong><p>{paso.texto}</p></div></li>)}
        </ol>
      </div>
      <Escena3D />
      <div className="cinta" aria-hidden="true"><div className="cinta-pista">{[0, 1].map(k => <span key={k}>{CINTA.map(t => <span key={t}>{t}<b>◆</b></span>)}</span>)}</div></div>
      <p className="story-footer">Banco de Alimentos de Bolivia · Cochabamba</p>
    </section>
    <section className="login-access" aria-labelledby="login-title">
      <div className="login-form-container"><span className="eyebrow text-red">Acceso del equipo</span>
        <h2 id="login-title">Bienvenido de nuevo</h2>
        <p className="subtitle">Ingresa con tu correo y contraseña.</p>
        <LoginForm />
        <div className="access-note"><span className="status-dot" /><p>Acceso exclusivo para el personal autorizado.</p></div>
      </div>
      <p className="academic-note">Prototipo académico · Universidad Privada del Valle</p>
    </section>
  </main>;
}
