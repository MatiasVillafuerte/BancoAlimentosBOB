import { Brand } from "@/components/brand";

// Se muestra mientras una página consulta la base. Reproduce el marco para que el cambio no parpadee.
export default function Cargando() {
  return <div className="app-layout" aria-busy="true">
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand light /></div>
      <nav aria-hidden="true" className="nav-esqueleto">
        {Array.from({ length: 8 }, (_, i) => <span key={i} className="esqueleto esqueleto-claro" style={{ width: `${55 + (i * 17) % 35}%` }} />)}
      </nav>
    </aside>
    <div className="app-main">
      <header className="topbar"><span className="esqueleto" style={{ width: 160, height: 14 }} /><span className="esqueleto" style={{ width: 150, height: 36, borderRadius: 10 }} /></header>
      <main className="page-content" role="status">
        <span className="sr-only">Cargando información…</span>
        <span className="esqueleto" style={{ width: 120, height: 22, borderRadius: 999 }} />
        <span className="esqueleto" style={{ width: "42%", height: 38, margin: "16px 0 12px" }} />
        <span className="esqueleto" style={{ width: "60%", height: 16, marginBottom: 32 }} />
        <div className="kpis">{Array.from({ length: 4 }, (_, i) => <div key={i} className="kpi kpi-esqueleto">
          <span className="esqueleto" style={{ width: "60%", height: 14 }} /><span className="esqueleto" style={{ width: "35%", height: 32, margin: "18px 0 12px" }} />
          <span className="esqueleto" style={{ width: "70%", height: 12 }} /></div>)}</div>
        <div className="panel-card"><span className="esqueleto" style={{ width: "30%", height: 18, marginBottom: 20 }} />
          {Array.from({ length: 5 }, (_, i) => <span key={i} className="esqueleto" style={{ width: "100%", height: 44, marginTop: 10, borderRadius: 10 }} />)}</div>
      </main>
    </div>
  </div>;
}
