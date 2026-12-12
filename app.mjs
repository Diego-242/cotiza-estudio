import { calcular } from "./calculo.mjs";

const clave = "cotiza-estudio-v1";
const editor = document.querySelector("#editor");
const listado = document.querySelector("#partidas");
const plantilla = document.querySelector("#partida-template");
const agregar = document.querySelector("#agregar");
const guardado = document.querySelector("#guardado");
const campos = ["emisor", "cliente", "referencia", "fecha", "moneda", "vigencia", "descuento", "impuesto", "notas"];
const maximo = 30;

function ejemplo() {
  const hoy = new Date();
  const fecha = [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  return {
    emisor: "Estudio Horizonte", cliente: "Café Central", referencia: "COT-001", fecha, moneda: "USD",
    vigencia: "15", descuento: "5", impuesto: "0", notas: "Incluye una ronda de ajustes y entrega de archivos finales.",
    partidas: [{ descripcion: "Diseño de página de inicio", cantidad: "1", precio: "180.00" },
      { descripcion: "Ajustes de contenido", cantidad: "2", precio: "32.50" }],
  };
}

function leer() {
  try {
    const borrador = JSON.parse(localStorage.getItem(clave) ?? "null");
    if (borrador && campos.every((campo) => typeof borrador[campo] === "string") && Array.isArray(borrador.partidas)
        && borrador.partidas.length >= 1 && borrador.partidas.length <= maximo
        && borrador.partidas.every((item) => item && ["descripcion", "precio", "cantidad"].every((campo) => typeof item[campo] === "string"))) {
      return borrador;
    }
  } catch {
    guardado.textContent = "El borrador anterior no está disponible.";
  }
  return ejemplo();
}

function datos() {
  const info = Object.fromEntries(campos.map((campo) => [campo, editor.elements.namedItem(campo).value]));
  info.partidas = [...listado.children].map((nodo) =>
    Object.fromEntries([...nodo.querySelectorAll("[data-field]")].map((input) => [input.dataset.field, input.value])));
  return info;
}

function cargarPartida(partida) {
  const fila = plantilla.content.cloneNode(true);
  for (const input of fila.querySelectorAll("[data-field]")) input.value = partida[input.dataset.field];
  listado.append(fila);
}

function cargar(estado) {
  for (const campo of campos) editor.elements.namedItem(campo).value = estado[campo];
  listado.replaceChildren();
  estado.partidas.forEach(cargarPartida);
  render();
}

function escribir(id, valor) {
  document.getElementById(id).textContent = valor;
}

function render() {
  const borrador = datos();
  const numeros = calcular(borrador.partidas, borrador.descuento, borrador.impuesto);
  const moneda = ["USD", "EUR"].includes(borrador.moneda) ? borrador.moneda : "USD";
  const formato = new Intl.NumberFormat("es", { style: "currency", currency: moneda, currencyDisplay: "code" });
  const mostrar = (centavos) => formato.format(centavos / 100);
  escribir("p-emisor", borrador.emisor || "Emisor");
  escribir("p-ref", borrador.referencia || "Sin referencia");
  escribir("p-cliente", borrador.cliente || "Cliente");
  escribir("p-fecha", borrador.fecha ? borrador.fecha.split("-").reverse().join("/") : "Pendiente");
  escribir("p-vigencia", borrador.vigencia ? `${borrador.vigencia} días` : "Pendiente");
  escribir("p-notas", borrador.notas);

  document.querySelector("#p-partidas").replaceChildren(...borrador.partidas.map((item, i) => {
    const fila = document.createElement("tr");
    for (const valor of [item.descripcion || "Por describir", item.cantidad || "0", mostrar(numeros.importes[i])]) {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.append(celda);
    }
    return fila;
  }));
  for (const concepto of ["subtotal", "descuento", "impuesto", "total"]) {
    escribir(`p-${concepto}`, mostrar(numeros[concepto]));
  }
  agregar.disabled = listado.children.length >= maximo;
  [...listado.children].forEach((fila, i) => {
    fila.querySelector("legend").textContent = `Partida ${i + 1}`;
    const boton = fila.querySelector(".quitar");
    boton.disabled = listado.children.length === 1;
    boton.setAttribute("aria-label", `Quitar partida ${i + 1}`);
  });
}

function guardar() {
  render();
  try {
    localStorage.setItem(clave, JSON.stringify(datos()));
    guardado.textContent = "Borrador guardado en este navegador.";
  } catch {
    guardado.textContent = "El borrador durará hasta que cierres la página.";
  }
}

editor.addEventListener("input", guardar);
agregar.addEventListener("click", () => {
  if (listado.children.length >= maximo) return;
  cargarPartida({ descripcion: "", cantidad: "1", precio: "0" });
  guardar();
  listado.lastElementChild.querySelector("input").focus();
});
listado.addEventListener("click", (evento) => {
  const boton = evento.target.closest(".quitar");
  if (!boton || listado.children.length <= 1) return;
  boton.closest("fieldset").remove();
  guardar();
  agregar.focus();
});
document.querySelector("#ejemplo").addEventListener("click", () => {
  if (window.confirm("¿Reemplazar el borrador con el ejemplo?")) {
    cargar(ejemplo());
    guardar();
  }
});
editor.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const sinNombre = [...editor.querySelectorAll("input[required]:not([type=number])")].find((input) => !input.value.trim());
  if (sinNombre) {
    guardado.textContent = "Completa los datos de la cotización antes de imprimir.";
    sinNombre.focus();
    return;
  }
  guardar();
  print();
});
cargar(leer());
