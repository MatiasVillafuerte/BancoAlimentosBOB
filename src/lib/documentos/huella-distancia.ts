/** Bits distintos entre dos huellas de 64 bits en hexadecimal (distancia de Hamming, 0–64). */
export function distanciaHuellas(a: string, b: string) {
  if (!/^[0-9a-f]{16}$/.test(a) || !/^[0-9a-f]{16}$/.test(b)) return 64;
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`), n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n;
}
/** Porcentaje de parecido para mostrar: 64 bits iguales = 100 %. */
export const similitud = (distancia: number) => Math.round((1 - distancia / 64) * 100);
/** Hasta 14 bits distintos se considera la misma foto o una muy parecida. */
export const UMBRAL_PARECIDA = 14;
