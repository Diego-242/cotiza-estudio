export function aCentavos(valor) {
  const texto = String(valor).trim();
  if (!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(texto)) return 0;
  const [entero, decimal = ""] = texto.replace(",", ".").split(".");
  return Number(entero) * 100 + Number(decimal.padEnd(2, "0"));
}

function porcentaje(valor) {
  return Math.min(aCentavos(valor), 10000);
}

function cantidadValida(valor) {
  const unidades = Number(valor);
  return Number.isInteger(unidades) && unidades > 0 && unidades <= 999 ? unidades : 0;
}

export function calcular(partidas, descuento, impuesto) {
  const importes = partidas.map((partida) => aCentavos(partida.precio) * cantidadValida(partida.cantidad));
  const subtotal = importes.reduce((suma, valor) => suma + valor, 0);
  const descuentoEnCentavos = Math.round(subtotal * porcentaje(descuento) / 10000);
  const base = subtotal - descuentoEnCentavos;
  const impuestoEnCentavos = Math.round(base * porcentaje(impuesto) / 10000);
  return { importes, subtotal, descuento: descuentoEnCentavos, impuesto: impuestoEnCentavos, total: base + impuestoEnCentavos };
}
