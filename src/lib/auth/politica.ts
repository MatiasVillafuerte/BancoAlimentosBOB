// Reglas para crear una contraseña nueva. No usa argon2, así que también la importa el navegador
// para mostrar la lista de requisitos mientras la persona escribe.

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

export const REQUISITOS = [
  { texto: `Al menos ${MIN_PASSWORD} caracteres`, cumple: (p: string) => p.length >= MIN_PASSWORD && p.length <= MAX_PASSWORD },
  { texto: "Una letra", cumple: (p: string) => /\p{L}/u.test(p) },
  { texto: "Un número", cumple: (p: string) => /\d/.test(p) },
  { texto: "Un símbolo, por ejemplo $ # ! - .", cumple: (p: string) => /[^\p{L}\d\s]/u.test(p) },
];

export function passwordValida(password: string) {
  return REQUISITOS.every(r => r.cumple(password));
}

export const MENSAJE_POLITICA = `La contraseña debe tener entre ${MIN_PASSWORD} y ${MAX_PASSWORD} caracteres, con al menos una letra, un número y un símbolo.`;
