import { exigirUsuario } from "@/lib/auth/http";
import { AppFrame } from "@/components/app-frame";
import { BuscadorImagen } from "@/components/documentos/buscador-imagen";
export const dynamic = "force-dynamic";
export const metadata = { title: "Buscar por fotografía" };
export default async function Busqueda() {
  const u = await exigirUsuario();
  return <AppFrame usuario={u} pagina="busqueda">
    <div className="page-heading"><div><span className="eyebrow text-red">Evidencias</span><h1>Buscar por <mark className="resalte">fotografía</mark></h1>
      <p>Sube o toma una foto de un producto, una caja o una entrega y encuentra los expedientes que tienen esa misma fotografía o una muy parecida.</p></div></div>
    <BuscadorImagen />
  </AppFrame>;
}
