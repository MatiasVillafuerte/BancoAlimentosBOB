import sharp from "sharp";

/**
 * Huella visual (dHash de 64 bits): la foto se reduce a 9×8 en gris y cada bit dice si un píxel es más claro
 * que su vecino derecho. Fotos iguales o casi iguales (recortadas, recomprimidas, con otro tamaño o brillo)
 * quedan a pocos bits de distancia. No reconoce objetos: encuentra la misma foto o una muy parecida.
 */
export async function huellaVisual(bytes: Buffer): Promise<string> {
  const datos = await sharp(bytes, { limitInputPixels: 25_000_000 }).rotate().grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let bits = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (datos[y * 9 + x] > datos[y * 9 + x + 1] ? 1n : 0n);
  return bits.toString(16).padStart(16, "0");
}
export { distanciaHuellas, similitud } from "./huella-distancia";
