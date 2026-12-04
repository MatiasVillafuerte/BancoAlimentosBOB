import assert from "node:assert/strict";
import { test } from "node:test";
import { interpretarCodigo } from "../src/lib/codigos";

test("el buscador reconoce códigos completos y abreviados", () => {
  const don = interpretarCodigo("DON-2026-0031");
  assert.equal(don?.coleccion, "donaciones");
  assert.ok(don?.patron.test("DON-2026-0031"));
  const corto = interpretarCodigo(" don 31 ");
  assert.ok(corto?.patron.test("DON-2025-0031") && corto.patron.test("DON-2026-0031"));
  assert.equal(corto?.patron.test("DON-2026-0310"), false);
  assert.equal(interpretarCodigo("ent-26")?.coleccion, "entregas");
  assert.ok(interpretarCodigo("l22")?.patron.test("L-0022"));
});

test("el buscador rechaza texto que no es un código", () => {
  for (const t of ["", "arroz", "DON-", "L-12345", "X-0001", ".*"]) assert.equal(interpretarCodigo(t), null);
});
