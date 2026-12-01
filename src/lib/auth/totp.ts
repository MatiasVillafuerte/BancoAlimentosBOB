import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Códigos de un solo uso basados en el tiempo (RFC 6238), los mismos que muestran
// Google Authenticator o Microsoft Authenticator: 6 dígitos que cambian cada 30 segundos.

export const PASO_SEGUNDOS = 30;
export const DIGITOS = 6;
export const EMISOR = "BAB Cochabamba";
const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// Las apps autenticadoras reciben la clave en Base32.
export function aBase32(bytes: Buffer) {
  let bits = 0, valor = 0, salida = "";
  for (const byte of bytes) {
    valor = (valor << 8) | byte; bits += 8;
    while (bits >= 5) { salida += ALFABETO[(valor >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) salida += ALFABETO[(valor << (5 - bits)) & 31];
  return salida;
}

export function desdeBase32(texto: string) {
  const limpio = texto.toUpperCase().replace(/[\s=]/g, "");
  let bits = 0, valor = 0;
  const bytes: number[] = [];
  for (const letra of limpio) {
    const i = ALFABETO.indexOf(letra);
    if (i < 0) throw new Error("Clave Base32 no válida");
    valor = (valor << 5) | i; bits += 5;
    if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}

export function nuevoSecreto() {
  return aBase32(randomBytes(20));
}

export function pasoActual(ahora: Date) {
  return Math.floor(ahora.getTime() / 1000 / PASO_SEGUNDOS);
}

export function codigoEnPaso(secreto: string, paso: number) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const hmac = createHmac("sha1", desdeBase32(secreto)).update(contador).digest();
  const desplazamiento = hmac[hmac.length - 1] & 15;
  const numero = (hmac.readUInt32BE(desplazamiento) & 0x7fffffff) % 10 ** DIGITOS;
  return String(numero).padStart(DIGITOS, "0");
}

// Acepta el paso actual y uno antes o después por si el reloj del teléfono está algo desfasado.
// Devuelve el paso usado para no aceptar el mismo código dos veces, o null si no coincide.
export function pasoDelCodigo(secreto: string, codigo: string, ahora: Date, ultimoPaso = -1): number | null {
  if (!/^\d{6}$/.test(codigo)) return null;
  const actual = pasoActual(ahora);
  for (const paso of [actual - 1, actual, actual + 1]) {
    if (paso > ultimoPaso && timingSafeEqual(Buffer.from(codigoEnPaso(secreto, paso)), Buffer.from(codigo))) return paso;
  }
  return null;
}

export function enlaceOtpauth(email: string, secreto: string) {
  const etiqueta = encodeURIComponent(`${EMISOR}:${email}`);
  return `otpauth://totp/${etiqueta}?secret=${secreto}&issuer=${encodeURIComponent(EMISOR)}&digits=${DIGITOS}&period=${PASO_SEGUNDOS}`;
}
