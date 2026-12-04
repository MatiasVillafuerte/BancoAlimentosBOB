import Link from "next/link";
import type { LoteMapa, MuelleBodega, ZonaMapa } from "@/lib/inventario/mapa";
import { BodegaIsometrica } from "./bodega-isometrica";

const peor = (ls: LoteMapa[]) => ls.some(l => l.nivel === "vencido") ? "vencido" : ls.some(l => l.nivel === "pronto") ? "pronto" : ls.length ? "ok" : "libre";
const dias = (l: LoteMapa) => l.dias === null ? "" : l.dias < 0 ? " · vencido" : ` · ${l.dias} d`;
function Chip({ l }: { l: LoteMapa }) {
  return <Link href={`/inventario/${l.id}`} className={`mapa-lote nivel-${l.nivel}`} title={`${l.codigo} · ${l.producto}`}>{l.codigo} {l.producto.toLowerCase()}{dias(l)}</Link>;
}

/** Vista de la bodega: cuatro zonas con cuatro estantes, coloreados por el lote que vence antes. */
export function MapaBodega({ zonas, muelle }: { zonas: ZonaMapa[]; muelle: MuelleBodega }) {
  return <section className="panel-card mapa-bodega" aria-labelledby="mapa-bodega-titulo">
    <div className="section-head"><div><h2 id="mapa-bodega-titulo">Mapa de la bodega</h2>
      <p className="section-sub">Cuatro zonas con cuatro estantes y el muelle de salida. Toca una caja para ver su lote; abajo, cada estante con el color de su lote más urgente.</p></div></div>
    <BodegaIsometrica zonas={zonas} muelle={muelle} />
    <div className="mapa-zonas">{zonas.map(z => <div className="mapa-zona" key={z.zona}>
      <div className="mapa-zona-cabecera"><strong>Zona {z.zona.slice(1)}</strong><span>{z.nombre}</span><em>{z.total} {z.total === 1 ? "lote" : "lotes"}</em></div>
      <div className="mapa-estantes">{z.estantes.map(e => <div key={e.estante} className={`mapa-estante estado-${peor(e.lotes)}`}>
        <span className="mapa-estante-nombre">{e.estante}</span>
        {e.lotes.length ? e.lotes.slice(0, 3).map(l => <Chip key={l.id} l={l} />) : <span className="mapa-libre">Libre</span>}
        {e.lotes.length > 3 && <span className="mapa-mas">+{e.lotes.length - 3} lotes</span>}
      </div>)}</div>
      {z.sinEstante.length > 0 && <div className={`mapa-sin-estante estado-${peor(z.sinEstante)}`}><span className="mapa-estante-nombre">En la zona, sin estante asignado</span>
        <div>{z.sinEstante.slice(0, 4).map(l => <Chip key={l.id} l={l} />)}{z.sinEstante.length > 4 && <span className="mapa-mas">+{z.sinEstante.length - 4}</span>}</div></div>}
    </div>)}</div>
    <ul className="mapa-leyenda" aria-label="Leyenda"><li className="estado-vencido">Vencido</li><li className="estado-pronto">Vence en 14 días o menos</li><li className="estado-ok">Con existencias</li><li className="estado-libre">Libre</li></ul>
  </section>;
}
