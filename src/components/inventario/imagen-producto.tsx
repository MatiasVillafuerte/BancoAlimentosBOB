// Ilustraciones propias de los alimentos, dibujadas en SVG con los colores del BAB.
// No son fotos: no hay imágenes de productos inventadas ni descargadas. La figura se elige por el
// nombre del producto (arroz, leche, pan…) y, si no se reconoce, por su categoría.

export type FiguraProducto = "saco" | "fideo" | "leche" | "yogur" | "pan" | "manzana" | "zanahoria" | "jugo" | "aceite" | "lata" | "frasco" | "limpieza" | "caja";

const PALABRAS: [FiguraProducto, RegExp][] = [
  ["limpieza", /detergente|jab[oó]n|lavandina|cloro|limpia|champ|desinfect|papel higi/],
  ["fideo", /fideo|tallar|espaguet|pasta|macarr/],
  ["saco", /arroz|quinua|az[uú]car|harina|ma[ií]z|trigo|avena|lenteja|frejol|poroto|sal\b|grano|cereal/],
  ["leche", /leche|lact|queso|mantequilla/],
  ["yogur", /yogur|postre|flan/],
  ["pan", /\bpan\b|pan |galleta|bizcoch|torta|marraqueta/],
  ["jugo", /jugo|n[eé]ctar|refresco|bebida/],
  ["manzana", /manzana|fruta|naranja|pl[aá]tano|banana|pera|durazno|uva|mandarina|papaya/],
  ["zanahoria", /zanahoria|verdura|papa|cebolla|tomate|lechuga|hortaliza|zapallo|choclo/],
  ["aceite", /aceite|vinagre/],
  ["lata", /at[uú]n|sardina|lata|conserva|enlatad/],
  ["frasco", /cacao|caf[eé]|chocolate|mermelada|miel|frasco|t[eé]\b|mate/]
];
const POR_CATEGORIA: Record<string, FiguraProducto> = { fresco: "manzana", "no perecedero": "saco", "lácteo": "leche", limpieza: "limpieza", otro: "caja" };

export function figuraDe(producto: string | null, categoria?: string | null): FiguraProducto {
  const nombre = (producto || "").toLowerCase();
  if (categoria === "limpieza") return "limpieza";
  return PALABRAS.find(([, re]) => re.test(nombre))?.[0] || POR_CATEGORIA[categoria || ""] || "caja";
}

/** Color de fondo de la figura según la categoría (los mismos tonos de la marca). */
export const TONO_CATEGORIA: Record<string, string> = { fresco: "verde", "no perecedero": "maiz", "lácteo": "lago", limpieza: "lila", otro: "vino" };

const DIBUJOS: Record<FiguraProducto, React.ReactNode> = {
  saco: <><path d="M14 15c2-4 18-4 20 0l3 22c.4 3-2 5-5 5H16c-3 0-5.4-2-5-5z" fill="#F7E7C2" stroke="#B8862B" strokeWidth="1.4" />
    <path d="M14 15c3 2 17 2 20 0" fill="none" stroke="#B8862B" strokeWidth="1.4" /><path d="M17 11c2 2 12 2 14 0" fill="none" stroke="#B8862B" strokeWidth="1.6" strokeLinecap="round" />
    <rect x="15" y="24" width="18" height="9" rx="2" fill="var(--maiz)" /><circle cx="20" cy="28.5" r="1.2" fill="#fff" /><circle cx="24" cy="28.5" r="1.2" fill="#fff" /><circle cx="28" cy="28.5" r="1.2" fill="#fff" /></>,
  fideo: <><rect x="12" y="10" width="24" height="30" rx="4" fill="#FCEFD2" stroke="#B8862B" strokeWidth="1.4" />
    <path d="M16 18c2-2 4 2 6 0s4 2 6 0 4 2 4 0M16 24c2-2 4 2 6 0s4 2 6 0 4 2 4 0M16 30c2-2 4 2 6 0s4 2 6 0 4 2 4 0" fill="none" stroke="var(--maiz)" strokeWidth="2" strokeLinecap="round" />
    <rect x="12" y="34" width="24" height="6" rx="2" fill="var(--bab-rojo)" /></>,
  leche: <><path d="M16 16l4-6h8l4 6v24a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" fill="#fff" stroke="#1E5FA8" strokeWidth="1.4" />
    <path d="M16 16h16" stroke="#1E5FA8" strokeWidth="1.4" /><path d="M16 26c5-3 11 3 16 0v14a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" fill="var(--lago)" />
    <circle cx="24" cy="33" r="3" fill="#fff" /></>,
  yogur: <><path d="M13 17h22l-3 23a3 3 0 0 1-3 2.6H19a3 3 0 0 1-3-2.6z" fill="#fff" stroke="#1E5FA8" strokeWidth="1.4" />
    <rect x="11" y="13" width="26" height="5" rx="2" fill="var(--lago)" /><path d="M16 27h16" stroke="var(--lila)" strokeWidth="3" strokeLinecap="round" />
    <circle cx="21" cy="34" r="1.6" fill="var(--bab-rojo)" /><circle cx="27" cy="35" r="1.6" fill="var(--bab-rojo)" /></>,
  pan: <><path d="M9 26c0-8 6-12 15-12s15 4 15 12c0 2-1 3-3 3v9a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3v-9c-2 0-3-1-3-3z" fill="#E0A25A" stroke="#8C5523" strokeWidth="1.4" />
    <path d="M17 19l3 5M24 17l0 6M31 19l-3 5" stroke="#F7D9A8" strokeWidth="2" strokeLinecap="round" /><path d="M12 30h24" stroke="#8C5523" strokeWidth="1" opacity=".5" /></>,
  manzana: <><path d="M24 17c-4-3-13-2-13 9 0 8 5 16 10 16 2 0 2-1 3-1s1 1 3 1c5 0 10-8 10-16 0-11-9-12-13-9z" fill="var(--bab-rojo)" />
    <path d="M24 17c0-3 1-6 3-8" fill="none" stroke="#5A3A1E" strokeWidth="1.8" strokeLinecap="round" /><path d="M26 12c3-3 8-2 9 0-3 2-6 2-9 0z" fill="var(--bab-verde)" />
    <ellipse cx="17" cy="24" rx="2" ry="4" fill="#fff" opacity=".35" /></>,
  zanahoria: <><path d="M30 14L13 38c-1 2 1 3 3 2l18-21z" fill="#E8772E" /><path d="M18 31l4 1M21 26l4 1M24 21l4 1" stroke="#B5531A" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M30 14c0-4 2-6 4-7M31 15c3-2 6-2 8-1M31 16c2 1 3 4 3 6" fill="none" stroke="var(--bab-verde)" strokeWidth="2.2" strokeLinecap="round" /></>,
  jugo: <><path d="M14 14h20v26a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2z" fill="#fff" stroke="#8C5523" strokeWidth="1.4" /><path d="M14 14l3-4h14l3 4" fill="#FCEFD2" stroke="#8C5523" strokeWidth="1.4" />
    <path d="M29 10l3-5" stroke="var(--bab-rojo)" strokeWidth="2" strokeLinecap="round" /><circle cx="24" cy="29" r="6" fill="#F39A2B" /><path d="M24 23v12M18 29h12" stroke="#FCEFD2" strokeWidth="1" /></>,
  aceite: <><path d="M21 7h6v5l3 4v24a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V16l3-4z" fill="#F6D86B" stroke="#B8862B" strokeWidth="1.4" />
    <rect x="20.5" y="5" width="7" height="4" rx="1" fill="var(--bab-verde)" /><rect x="18" y="24" width="12" height="9" rx="1.5" fill="#fff" /><circle cx="24" cy="28.5" r="2.2" fill="var(--maiz)" /></>,
  lata: <><ellipse cx="24" cy="15" rx="11" ry="4" fill="#D5D8DF" stroke="#7B8191" strokeWidth="1.2" /><path d="M13 15v20c0 2.2 5 4 11 4s11-1.8 11-4V15" fill="#E9ECF1" stroke="#7B8191" strokeWidth="1.2" />
    <path d="M13 21c0 2.2 5 4 11 4s11-1.8 11-4v9c0 2.2-5 4-11 4s-11-1.8-11-4z" fill="var(--lago)" /><path d="M20 27l3 2 5-4" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" /></>,
  frasco: <><rect x="15" y="9" width="18" height="6" rx="2" fill="var(--vino-profundo)" /><path d="M14 15h20v23a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="#fff" stroke="#6B3A2A" strokeWidth="1.4" />
    <path d="M14 26h20v12a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="#7A4A2E" /><ellipse cx="21" cy="21" rx="2" ry="3" fill="#7A4A2E" opacity=".25" /></>,
  limpieza: <><path d="M19 15h10l3 6v19a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V21z" fill="var(--lila)" /><rect x="20" y="9" width="8" height="6" rx="1.5" fill="#fff" stroke="#6B5CA5" strokeWidth="1.2" />
    <path d="M28 11h6" stroke="#6B5CA5" strokeWidth="2" strokeLinecap="round" /><rect x="19" y="26" width="10" height="9" rx="1.5" fill="#fff" /><circle cx="35" cy="8" r="1.2" fill="#6B5CA5" /><circle cx="38" cy="11" r="1" fill="#6B5CA5" /></>,
  caja: <><path d="M8 18l16-7 16 7-16 7z" fill="#E0B57E" stroke="#8C5523" strokeWidth="1.2" strokeLinejoin="round" /><path d="M8 18v17l16 7V25z" fill="#C9965B" stroke="#8C5523" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M40 18v17l-16 7V25z" fill="#B07E45" stroke="#8C5523" strokeWidth="1.2" strokeLinejoin="round" /><path d="M16 14.5l16 7v5" fill="none" stroke="#F3DDB9" strokeWidth="2.2" /></>
};

/** Ilustración del producto en un recuadro del color de su categoría. Decorativa: el nombre va en el texto de al lado. */
export function ImagenProducto({ producto, categoria, tamano = 40 }: { producto: string | null; categoria?: string | null; tamano?: number }) {
  const figura = figuraDe(producto, categoria);
  return <span className={`imagen-producto tono-${TONO_CATEGORIA[categoria || ""] || "vino"}`} style={{ width: tamano, height: tamano }} aria-hidden="true">
    <svg viewBox="0 0 48 48" width={tamano * .82} height={tamano * .82} focusable="false">{DIBUJOS[figura]}</svg></span>;
}
