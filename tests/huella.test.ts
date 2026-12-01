import assert from "node:assert/strict";
import { test } from "node:test";
import { distanciaHuellas, similitud, UMBRAL_PARECIDA } from "../src/lib/documentos/huella-distancia";

test("la distancia entre huellas cuenta los bits distintos", () => {
  assert.equal(distanciaHuellas("ffffffffffffffff", "ffffffffffffffff"), 0);
  assert.equal(distanciaHuellas("0000000000000000", "ffffffffffffffff"), 64);
  assert.equal(distanciaHuellas("0000000000000000", "0000000000000007"), 3);
  assert.equal(distanciaHuellas("zz", "0000000000000000"), 64);
  assert.equal(similitud(0), 100);
  assert.equal(similitud(16), 75);
  assert.ok(UMBRAL_PARECIDA < 32);
});
