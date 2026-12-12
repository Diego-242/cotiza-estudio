import assert from "node:assert/strict";
import test from "node:test";
import { aCentavos, calcular } from "./calculo.mjs";
import {
  cambiarEstado, cotizacionCompleta, crearCotizacion, estadoInicial, estadoVisible, fechaVencimiento, normalizarEstado,
} from "./modelo.mjs";

test("convierte decimales a enteros y descarta precios incompletos", () => {
  assert.equal(aCentavos("0,10"), 10);
  assert.equal(aCentavos("32.5"), 3250);
  assert.equal(aCentavos(".5"), 50);
  assert.equal(aCentavos("1.234"), 0);
  assert.equal(aCentavos(""), 0);
});

test("aplica el descuento antes del impuesto, con redondeo a centavos", () => {
  const resumen = calcular([{ cantidad: 1, precio: "180" }, { cantidad: 2, precio: "32.50" }], 5, 15);
  assert.deepEqual(resumen, { importes: [18000, 6500], subtotal: 24500, descuento: 1225, impuesto: 3491, total: 26766,
    anticipo: 0, saldo: 26766 });
});

test("un descuento completo deja en cero la base", () => {
  assert.equal(calcular([{ cantidad: "3", precio: "0.10" }], 100, 10).total, 0);
  assert.equal(calcular([{ cantidad: "0", precio: "1" }], 0, 0).total, 0);
});

test("redondea horas fraccionarias por partida y calcula el saldo del anticipo", () => {
  const resumen = calcular([{ cantidad: "2.55", precio: "19.99" }, { cantidad: "0.5", precio: "0.01" }], "5", "15", "30");
  assert.deepEqual(resumen, { importes: [5097, 1], subtotal: 5098, descuento: 255, impuesto: 726, total: 5569,
    anticipo: 1671, saldo: 3898 });
});

const ahora = new Date(2026, 11, 12, 12);

test("migra el borrador v1 y continúa la numeración sin modificar sus datos", () => {
  const anterior = {
    emisor: "Estudio Uno", cliente: "Cliente anterior", referencia: "COT-178", fecha: "2026-11-02", moneda: "EUR",
    vigencia: "15", descuento: "5", impuesto: "20", notas: "Conservar", partidas: [{ descripcion: "Instalación", cantidad: "2", precio: "45" }],
  };
  const espacio = estadoInicial(anterior, { ahora, id: "migrada" });
  const c = espacio.cotizaciones[0];
  assert.equal(c.empresa.nombre, anterior.emisor);
  assert.equal(c.cliente.nombre, anterior.cliente);
  assert.equal(c.referencia, anterior.referencia);
  assert.equal(c.fecha, anterior.fecha);
  assert.deepEqual(c.partidas, anterior.partidas);
  assert.equal(crearCotizacion(espacio, { ahora, id: "segunda" }).referencia, "COT-179");
});

test("conserva la fotografía de la propuesta enviada y permite revisarla como otro borrador", () => {
  const espacio = estadoInicial(null, { ahora, id: "muestra" });
  const muestra = espacio.cotizaciones[0];
  assert(cotizacionCompleta(muestra));
  const enviada = cambiarEstado(muestra, "enviada", ahora);
  assert.equal(enviada.historial[0].estado, "enviada");
  assert.equal(estadoVisible(enviada, "2026-12-28"), "vencida");
  assert.equal(estadoVisible(enviada, "2026-12-27"), "enviada");
  const aceptada = cambiarEstado(enviada, "aceptada", ahora);
  assert.equal(estadoVisible(aceptada, "2027-05-05"), "aceptada");
  assert.throws(() => cambiarEstado(aceptada, "enviada", ahora));
  const revision = crearCotizacion(espacio, { origen: aceptada, ahora, id: "revision" });
  revision.partidas[0].precio = "2";
  assert.notEqual(aceptada.partidas[0].precio, revision.partidas[0].precio);
  assert.equal(revision.estado, "borrador");
  assert.equal(revision.historial.length, 0);
});

test("evita referencias repetidas aunque se renombren borradores", () => {
  const espacio = estadoInicial(null, { ahora, id: "muestra" });
  espacio.cotizaciones[0].referencia = "cot-002";
  assert.equal(crearCotizacion(espacio, { ahora, id: "nueva" }).referencia, "COT-003");
});

test("valida una copia completa y rechaza IDs, referencias y estados inválidos", () => {
  const espacio = estadoInicial(null, { ahora, id: "muestra" });
  assert.deepEqual(normalizarEstado(JSON.parse(JSON.stringify(espacio))), espacio);
  const duplicada = { ...espacio, cotizaciones: [...espacio.cotizaciones, { ...espacio.cotizaciones[0], id: "duplicada" }] };
  assert.throws(() => normalizarEstado(duplicada), /referencias/i);
  assert.throws(() => normalizarEstado({ ...espacio, cotizaciones: [...espacio.cotizaciones, espacio.cotizaciones[0]] }), /identificador/i);
  assert.throws(() => normalizarEstado({ ...espacio, cotizaciones: [{ ...espacio.cotizaciones[0], estado: "constructor" }] }), /incompatibles/i);
  assert.throws(() => normalizarEstado({ ...espacio, cotizaciones: [{ ...espacio.cotizaciones[0], estado: "enviada", partidas: [{ descripcion: "" }] }] }), /incompletos/i);
  assert.equal(fechaVencimiento("2024-02-28", "2"), "2024-03-01");
  assert.equal(fechaVencimiento("2026-02-30", "2"), "");
});
