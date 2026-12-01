import { z } from "zod";

/** Un punto GPS del viaje. t = instante en milisegundos según el celular. */
export const puntoSchema = z.object({
  lat: z.number().finite().min(-90).max(90), lng: z.number().finite().min(-180).max(180),
  precision: z.number().finite().min(0).max(100_000), t: z.number().int().min(1_600_000_000_000).max(4_000_000_000_000)
}).strict();
export const recorridoSchema = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("iniciar") }).strict(),
  z.object({ accion: z.literal("puntos"), puntos: z.array(puntoSchema).min(1).max(200) }).strict(),
  z.object({ accion: z.literal("finalizar") }).strict()
]);
export type PuntoRecorrido = z.infer<typeof puntoSchema>;
/** Máximo de puntos guardados por viaje (≈ 11 h con un punto cada 20 s). */
export const MAX_PUNTOS = 2000;
/** Puntos con error de más de 150 m no dibujan calles: se descartan. */
export const PRECISION_MAXIMA = 150;

const rad = (g: number) => g * Math.PI / 180;
/** Distancia en metros entre dos coordenadas (fórmula del haversine). */
export function metrosEntre(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function distanciaTotal(puntos: { lat: number; lng: number }[]) {
  let m = 0; for (let i = 1; i < puntos.length; i++) m += metrosEntre(puntos[i - 1], puntos[i]); return m;
}
/** Quita puntos imprecisos y saltos imposibles (más de 50 m/s ≈ 180 km/h). */
export function limpiarPuntos<T extends PuntoRecorrido>(puntos: T[]) {
  const ordenados = [...puntos].filter(p => p.precision <= PRECISION_MAXIMA).sort((a, b) => a.t - b.t), r: T[] = [];
  for (const p of ordenados) {
    const u = r[r.length - 1];
    if (!u) { r.push(p); continue; }
    const seg = Math.max((p.t - u.t) / 1000, 1), m = metrosEntre(u, p);
    if (m / seg > 50) continue;
    if (m < 3 && p.t - u.t < 60_000) continue; // detenido: no repite el mismo lugar
    r.push(p);
  }
  return r;
}
export interface VistaRecorrido {
  estado: "sin_iniciar" | "en_curso" | "finalizado"; iniciadoEn: string | null; finalizadoEn: string | null;
  responsable: string | null; propio: boolean; puntos: { lat: number; lng: number; t: number }[]; metros: number; minutos: number;
}
