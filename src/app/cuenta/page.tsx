import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame, rolVisible } from "@/components/app-frame";
import { PasswordForm } from "./password-form";
import { DosPasos } from "./dos-pasos";
import { estadoDosPasos } from "@/lib/auth/dos-pasos";
export const dynamic = "force-dynamic";
export const metadata = { title: "Mi cuenta" };

export default async function Cuenta() {
  const usuario = await exigirUsuario();
  const dosPasos = await estadoDosPasos(usuario.id);
  return <AppFrame usuario={usuario} pagina="cuenta"><div className="page-heading"><div><span className="eyebrow text-red">Acceso personal</span><h1>Mi <mark className="resalte">cuenta</mark></h1><p>Tu información de contacto y la seguridad de tu acceso.</p></div></div>
    <div className="account-grid"><section className="panel-card"><div className="perfil-cabecera"><span className="perfil-avatar" aria-hidden="true">{usuario.nombre.split(" ").slice(0, 2).map(p => p[0]).join("").toUpperCase()}</span>
      <div><h2>{usuario.nombre}</h2><span className="active-tag">{rolVisible[usuario.rol]}</span></div></div><dl className="profile-list">
      <div><dt>Nombre</dt><dd>{usuario.nombre}</dd></div><div><dt>Correo</dt><dd>{usuario.email}</dd></div>
      <div><dt>Teléfono</dt><dd>{usuario.telefono || "Sin registrar"}</dd></div><div><dt>Rol</dt><dd>{rolVisible[usuario.rol]}</dd></div>
      <div><dt>Estado</dt><dd><span className="active-tag">Activa</span></dd></div></dl>
    </section><section className="panel-card"><h2>Cambiar contraseña</h2><p>Al cambiarla, solo quedará abierta esta sesión.</p><PasswordForm /></section>
      <section className="panel-card"><h2>Verificación en dos pasos</h2><DosPasos activo={dosPasos.activo} /></section></div>
  </AppFrame>;
}
