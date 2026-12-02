const ZONA = "America/La_Paz";

// Clave "AAAA-MM" de los últimos seis meses, en hora de Bolivia.
export function ultimosMeses(ahora: Date) {
  const partes = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: ZONA }).format(ahora).split("-");
  let anio = Number(partes[0]), mes = Number(partes[1]);
  const meses: { clave: string; etiqueta: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const fecha = new Date(Date.UTC(anio, mes - 1, 15));
    meses.unshift({ clave: `${anio}-${String(mes).padStart(2, "0")}`,
      etiqueta: new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" }).format(fecha).replace(".", "") });
    mes--; if (mes === 0) { mes = 12; anio--; }
  }
  return meses;
}
