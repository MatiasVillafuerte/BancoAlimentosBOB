import Link from "next/link";
import { Brand } from "./brand";
import { LogoutButton } from "./logout-button";
import { Icono } from "./iconos";
import type { UsuarioPublico } from "@/lib/auth/types";

export const rolVisible = { administrador: "Administración", coordinador: "Coordinación", voluntario: "Voluntariado" };
const paginas = { panel: "Resumen", donaciones: "Donaciones", inventario: "Inventario", movimientos: "Movimientos", entregas: "Entregas", alertas: "Pendientes", trazabilidad: "Trazabilidad", archivos: "Archivos", busqueda: "Buscar por foto", informes: "Informes", organizaciones: "Organizaciones", catalogos: "Catálogos", usuarios: "Equipo", cuenta: "Mi cuenta", ir: "Buscar por código" };
type Pagina = keyof typeof paginas;
const grupos: { titulo: string; paginas: Pagina[] }[] = [
  { titulo: "Operación", paginas: ["panel", "donaciones", "inventario", "movimientos", "entregas", "alertas", "trazabilidad", "archivos", "busqueda"] },
  { titulo: "Gestión", paginas: ["informes", "organizaciones", "catalogos", "usuarios"] }
];

function fechaHoy() {
  return new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" }).format(new Date());
}

export function AppFrame({ usuario, pagina, children }: { usuario: UsuarioPublico; pagina: Pagina; children: React.ReactNode }) {
  const visible = (key: Pagina) => usuario.rol !== "voluntario" || !["trazabilidad", "informes", "organizaciones", "usuarios"].includes(key);
  return <div className="app-layout" data-rol={usuario.rol}>
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <aside className="sidebar">
      <span className="aguayo sidebar-aguayo" aria-hidden="true" />
      <Link href="/panel" className="sidebar-brand" aria-label="Ir al resumen"><Brand light /></Link>
      <nav aria-label="Navegación principal">
        {grupos.map(grupo => <div className="nav-grupo" key={grupo.titulo}>
          <span className="nav-titulo">{grupo.titulo === "Operación" && usuario.rol === "voluntario" ? "Mi trabajo" : grupo.titulo}</span>
          {grupo.paginas.filter(visible).map(key =>
            <Link key={key} href={key === "organizaciones" ? "/catalogos/organizaciones" : `/${key}`} aria-current={pagina === key ? "page" : undefined}><Icono nombre={key} /> {paginas[key]}</Link>)}
        </div>)}
      </nav>
      <div className="sidebar-usuario">
        <Link href="/cuenta" className="usuario-enlace" aria-current={pagina === "cuenta" ? "page" : undefined}>
          <span className="avatar" aria-hidden="true">{usuario.nombre.slice(0, 1).toUpperCase()}</span>
          <span className="usuario-datos"><strong>{usuario.nombre}</strong><small className={`rol-chip rol-${usuario.rol}`}>{rolVisible[usuario.rol]}</small></span>
        </Link>
        <LogoutButton />
      </div>
    </aside>
    <div className="app-main">
      <header className="topbar">
        <div className="topbar-ruta"><span>Cochabamba</span><Icono nombre="derecha" tamano={14} /><strong>{paginas[pagina]}</strong></div>
        <div className="topbar-acciones">
          <form action="/ir" role="search" className="topbar-buscar"><label htmlFor="buscar-codigo" className="sr-only">Buscar por código</label>
            <Icono nombre="lupa" tamano={15} /><input id="buscar-codigo" name="codigo" placeholder="DON-, L- o ENT-…" autoComplete="off" maxLength={40} required /></form>
          <span className="topbar-fecha">{fechaHoy()}</span>
          {pagina !== "donaciones" && <Link className="button button-small" href="/donaciones/nueva"><Icono nombre="mas" tamano={16} /> Registrar donación</Link>}
        </div>
      </header>
      <main id="contenido" className="page-content">{children}</main>
    </div>
  </div>;
}
