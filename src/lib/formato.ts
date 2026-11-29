export function fechaVisible(fecha: string | null, hora = false) {
  if (!fecha) return "Sin registro";
  return new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", ...(hora ? { timeStyle: "short" as const } : {}), timeZone: "America/La_Paz" }).format(new Date(fecha));
}

// Días que faltan para vencer, contados por fecha en Bolivia.
export function textoVence(fecha: string) {
  const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz" }).format(d);
  const dias = Math.round((Date.parse(dia(new Date(fecha))) - Date.parse(dia(new Date()))) / 86400000);
  if (dias <= 0) return "Vence hoy";
  return dias === 1 ? "Vence mañana" : `Vence en ${dias} días`;
}
