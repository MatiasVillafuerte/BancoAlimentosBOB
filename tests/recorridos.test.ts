import assert from "node:assert/strict";
import { test } from "node:test";
import { distanciaTotal, limpiarPuntos, metrosEntre, recorridoSchema } from "../src/lib/recorridos/modelo";

const t0 = Date.UTC(2026, 11, 1, 22, 0);
test("la distancia del viaje usa coordenadas reales", () => {
  // Plaza 14 de Septiembre → Cristo de la Concordia (Cochabamba): ≈ 4,4 km en línea recta.
  const m = metrosEntre({ lat: -17.3936, lng: -66.1570 }, { lat: -17.3842, lng: -66.1170 });
  assert.ok(m > 4000 && m < 4800, String(m));
});
test("se descartan puntos imprecisos, repetidos y saltos imposibles", () => {
  const p = (lat: number, lng: number, s: number, precision = 10) => ({ lat, lng, precision, t: t0 + s * 1000 });
  const limpios = limpiarPuntos([p(-17.39, -66.15, 0), p(-17.39, -66.15, 20), p(-17.391, -66.151, 40), p(-17.5, -66.3, 50), p(-17.392, -66.152, 60, 900), p(-17.392, -66.152, 80)]);
  assert.equal(limpios.length, 3);
  assert.ok(distanciaTotal(limpios) > 200);
});
test("el recorrido solo admite acciones y puntos válidos", () => {
  assert.equal(recorridoSchema.safeParse({ accion: "iniciar" }).success, true);
  assert.equal(recorridoSchema.safeParse({ accion: "puntos", puntos: [{ lat: -17.39, lng: -66.15, precision: 8, t: t0 }] }).success, true);
  assert.equal(recorridoSchema.safeParse({ accion: "puntos", puntos: [{ lat: 120, lng: -66.15, precision: 8, t: t0 }] }).success, false);
  assert.equal(recorridoSchema.safeParse({ accion: "puntos", puntos: [] }).success, false);
  assert.equal(recorridoSchema.safeParse({ accion: "borrar" }).success, false);
});
