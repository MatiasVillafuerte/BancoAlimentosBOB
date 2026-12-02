import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32, libroXlsx } from "../src/lib/xlsx";

test("el CRC-32 coincide con el valor de referencia", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")).toString(16), "cbf43926");
});
test("el libro es un ZIP con hoja, estilos y texto escapado", () => {
  const b = libroXlsx([{ nombre: "Entregas", columnas: [{ titulo: "Código" }, { titulo: "Nota" }], filas: [["ENT-1", "a < b & c"], ["ENT-2", 3]] }]);
  assert.deepEqual([...b.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const texto = new TextDecoder().decode(b);
  assert.ok(texto.includes("xl/worksheets/sheet1.xml") && texto.includes("a &lt; b &amp; c") && texto.includes("<v>3</v>"));
});
