import { test } from "node:test";
import assert from "node:assert/strict";
import { aBase32, codigoEnPaso, desdeBase32, enlaceOtpauth, pasoDelCodigo } from "../src/lib/auth/totp";

// Clave de los ejemplos de la RFC 6238 ("12345678901234567890" en ASCII).
const secreto = aBase32(Buffer.from("12345678901234567890"));

test("Base32 ida y vuelta", () => {
  assert.equal(secreto, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.equal(desdeBase32(secreto).toString(), "12345678901234567890");
});

test("códigos de la RFC 6238 (últimos 6 dígitos)", () => {
  assert.equal(codigoEnPaso(secreto, Math.floor(59 / 30)), "287082");
  assert.equal(codigoEnPaso(secreto, Math.floor(1111111109 / 30)), "081804");
  assert.equal(codigoEnPaso(secreto, Math.floor(1234567890 / 30)), "005924");
});

test("acepta un paso de desfase y rechaza códigos repetidos o viejos", () => {
  const ahora = new Date(1234567890 * 1000), paso = Math.floor(1234567890 / 30);
  assert.equal(pasoDelCodigo(secreto, "005924", ahora), paso);
  assert.equal(pasoDelCodigo(secreto, codigoEnPaso(secreto, paso - 1), ahora), paso - 1);
  assert.equal(pasoDelCodigo(secreto, "005924", ahora, paso), null);
  assert.equal(pasoDelCodigo(secreto, codigoEnPaso(secreto, paso - 2), ahora), null);
  assert.equal(pasoDelCodigo(secreto, "12a456", ahora), null);
});

test("enlace para la app autenticadora", () => {
  assert.match(enlaceOtpauth("a@b.com", secreto), /^otpauth:\/\/totp\/BAB%20Cochabamba%3Aa%40b\.com\?secret=GEZD/);
});
