import assert from "node:assert/strict";
import test from "node:test";
import { aCentavos, calcular } from "./calculo.mjs";

test("convierte decimales a enteros y descarta precios incompletos", () => {
  assert.equal(aCentavos("0,10"), 10);
  assert.equal(aCentavos("32.5"), 3250);
  assert.equal(aCentavos("1.234"), 0);
  assert.equal(aCentavos(""), 0);
});

test("aplica el descuento antes del impuesto, con redondeo a centavos", () => {
  const resumen = calcular([{ cantidad: 1, precio: "180" }, { cantidad: 2, precio: "32.50" }], 5, 15);
  assert.deepEqual(resumen, { importes: [18000, 6500], subtotal: 24500, descuento: 1225, impuesto: 3491, total: 26766 });
});

test("un descuento completo deja en cero la base", () => {
  assert.equal(calcular([{ cantidad: "3", precio: "0.10" }], 100, 10).total, 0);
  assert.equal(calcular([{ cantidad: "2.5", precio: "1" }], 0, 0).total, 0);
});
