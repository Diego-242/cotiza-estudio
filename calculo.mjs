export function aCentavos(valor) {
  const texto = String(valor).trim();
  if (!/^(?:\d{1,5}(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(texto)) return 0;
  const [entero, decimal = ""] = texto.replace(",", ".").split(".");
  return Number(entero) * 100 + Number(decimal.padEnd(2, "0"));
}

function porcentaje(valor) {
  return Math.min(aCentavos(valor), 10000);
}

function cantidadEnCentesimas(valor) {
  const unidades = aCentavos(valor);
  return unidades > 0 && unidades <= 99999 ? unidades : 0;
}

export function calcular(partidas, descuento, impuesto, anticipo = "0") {
  const importes = partidas.map(({ precio, cantidad }) => Math.round(aCentavos(precio) * cantidadEnCentesimas(cantidad) / 100));
  const subtotal = importes.reduce((suma, valor) => suma + valor, 0);
  const descuentoEnCentavos = Math.round(subtotal * porcentaje(descuento) / 10000);
  const base = subtotal - descuentoEnCentavos;
  const impuestoEnCentavos = Math.round(base * porcentaje(impuesto) / 10000);
  const total = base + impuestoEnCentavos;
  const anticipoEnCentavos = Math.round(total * porcentaje(anticipo) / 10000);
  return { importes, subtotal, descuento: descuentoEnCentavos, impuesto: impuestoEnCentavos,
    total, anticipo: anticipoEnCentavos, saldo: total - anticipoEnCentavos };
}
