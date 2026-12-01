import { REQUISITOS } from "@/lib/auth/politica";

// Lista de requisitos que se marcan a medida que se escribe la contraseña.
export function RequisitosPassword({ valor }: { valor: string }) {
  return <ul className="requisitos-password" aria-label="Requisitos de la contraseña">
    {REQUISITOS.map(r => { const ok = r.cumple(valor);
      return <li key={r.texto} className={ok ? "cumple" : undefined}><span aria-hidden="true">{ok ? "✓" : "•"}</span> {r.texto}<span className="sr-only">{ok ? ": cumple" : ": falta"}</span></li>; })}
  </ul>;
}
