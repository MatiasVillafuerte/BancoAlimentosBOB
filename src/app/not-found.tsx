import Link from "next/link";
export default function NotFound() {
  return <main className="fallback-page"><span className="fallback-codigo" aria-hidden="true">404</span>
    <h1>No encontramos esta página</h1><p>Puede que el enlace esté incompleto o que el registro ya no exista.</p>
    <Link className="button" href="/panel">Volver al resumen</Link></main>;
}
