import { aCentavos, calcular } from "./calculo.mjs";
import {
  cambiarEstado, CLAVE, CLAVE_ANTERIOR, claveReferencia, cotizacionCompleta, crearCotizacion,
  estadoInicial, estadoVisible, ESTADOS, fechaVencimiento, MAX_FICHAS, MAX_PARTIDAS, MONEDAS,
  normalizarEstado, PARTIDA_VACIA,
} from "./modelo.mjs";

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const partidas = $("partidas");
const campos = [
  "referencia", "fecha", "moneda", "vigencia", "descuento", "impuesto", "anticipo", "notas",
  "empresa.nombre", "empresa.correo", "empresa.telefono", "empresa.identificacion", "empresa.direccion",
  "cliente.nombre", "cliente.correo", "cliente.telefono", "cliente.identificacion",
];
const vistas = ["lista", "editor", "clientes", "catalogo", "ajustes"];
const formatoFecha = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" });
let cotizacionId;
let clienteId;
let servicioId;
let datosGuardados;
let almacenamientoBloqueado = false;
let estado = leerEstado();

function aviso(texto) {
  $("aviso-almacen").textContent = texto;
  $("aviso-almacen").hidden = !texto;
}

function mensaje(texto) {
  $("mensaje").textContent = texto;
  $("mensaje").hidden = !texto;
}

function leerEstado() {
  try {
    datosGuardados = localStorage.getItem(CLAVE);
    if (datosGuardados !== null) return normalizarEstado(JSON.parse(datosGuardados));
    const anterior = localStorage.getItem(CLAVE_ANTERIOR);
    if (anterior) return estadoInicial(JSON.parse(anterior));
  } catch {
    almacenamientoBloqueado = true;
    aviso("No se pudo leer el almacenamiento local. Puedes importar una copia o trabajar temporalmente en esta sesión.");
  }
  return estadoInicial();
}

function persistir({ reemplazar = false } = {}) {
  if (almacenamientoBloqueado && !reemplazar) return false;
  try {
    if (!reemplazar && localStorage.getItem(CLAVE) !== datosGuardados) {
      aviso("El espacio cambió en otra pestaña. Exporta esta sesión si quieres conservarla antes de recargar.");
      return false;
    }
    const contenido = JSON.stringify(estado);
    localStorage.setItem(CLAVE, contenido);
    datosGuardados = contenido;
    almacenamientoBloqueado = false;
    aviso("");
    return true;
  } catch {
    aviso("No se pudo guardar en el navegador. Exporta una copia antes de cerrar esta página.");
    return false;
  }
}

window.addEventListener("storage", (evento) => {
  if (evento.key === CLAVE && evento.newValue !== datosGuardados) {
    aviso("Hay cambios en otra pestaña. Exporta esta sesión si quieres conservarla antes de recargar.");
  }
});

function irA(vista, moverFoco = true) {
  for (const nombre of vistas) $("vista-" + nombre).hidden = nombre !== vista;
  for (const boton of document.querySelectorAll(".barra nav button")) {
    if (boton.dataset.ver === vista || (vista === "editor" && boton.dataset.ver === "lista")) boton.setAttribute("aria-current", "page");
    else boton.removeAttribute("aria-current");
  }
  if (vista === "lista") actualizarLista();
  if (vista === "clientes") actualizarFichas("clientes");
  if (vista === "catalogo") actualizarFichas("catalogo");
  if (vista === "ajustes") {
    for (const [clave, valor] of Object.entries(estado.empresa)) $("form-negocio").elements.namedItem(clave).value = valor;
    $("quitar-ejemplos").hidden = !estado.cotizaciones.some((item) => item.ejemplo);
  }
  if (moverFoco) {
    window.scrollTo(0, 0);
    $("titulo-" + vista).focus({ preventScroll: true });
  }
}

function moneda(importe, codigo) {
  return new Intl.NumberFormat("es", { style: "currency", currency: codigo, currencyDisplay: "code", minimumFractionDigits: 2 }).format(importe / 100);
}

function fecha(valor) {
  return valor ? formatoFecha.format(new Date(valor + (valor.length === 10 ? "T00:00:00Z" : ""))) : "—";
}

function importes(cotizacion) {
  return calcular(cotizacion.partidas, cotizacion.descuento, cotizacion.impuesto, cotizacion.anticipo);
}

function boton(texto, accion, clases) {
  const elemento = document.createElement("button");
  elemento.type = "button";
  elemento.textContent = texto;
  if (clases) elemento.className = clases;
  elemento.addEventListener("click", accion);
  return elemento;
}

function texto(tag, contenido, clases) {
  const nodo = document.createElement(tag);
  nodo.textContent = contenido;
  if (clases) nodo.className = clases;
  return nodo;
}

function etiquetaEstado(cotizacion, elemento = document.createElement("span")) {
  const actual = estadoVisible(cotizacion);
  elemento.className = "estado estado-" + actual;
  elemento.textContent = ESTADOS[actual] + (cotizacion.ejemplo ? " · Ejemplo" : "");
  return elemento;
}

function actualizarLista() {
  const cotizaciones = estado.cotizaciones;
  const borradores = cotizaciones.filter((c) => !c.ejemplo && c.estado === "borrador");
  const enviadas = cotizaciones.filter((c) => !c.ejemplo && estadoVisible(c) === "enviada");
  const aceptadas = cotizaciones.filter((c) => !c.ejemplo && c.estado === "aceptada");
  $("metrica-borradores").textContent = borradores.length;
  $("metrica-enviadas").textContent = enviadas.length;
  $("metrica-aceptadas").textContent = aceptadas.length;
  const porMoneda = new Map();
  for (const c of aceptadas) porMoneda.set(c.moneda, (porMoneda.get(c.moneda) ?? 0) + importes(c).total);
  $("metrica-importes").textContent = [...porMoneda].map(([c, total]) => moneda(total, c)).join(" · ");

  const buscar = $("busqueda").value.trim().toLocaleLowerCase("es");
  const filtro = $("filtro").value;
  const visibles = cotizaciones
    .filter((c) => (!filtro || filtro === estadoVisible(c)) && (c.cliente.nombre + " " + c.referencia).toLocaleLowerCase("es").includes(buscar))
    .sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  $("lista-cotizaciones").replaceChildren(...visibles.map((c) => {
    const fila = document.createElement("tr");
    const cliente = document.createElement("td");
    cliente.append(boton(c.cliente.nombre || "Cliente por definir", () => abrir(c.id), "texto cliente-cotizacion"));
    const estadoCelda = document.createElement("td");
    estadoCelda.append(etiquetaEstado(c));
    const acciones = document.createElement("td");
    const abrirCotizacion = boton("Abrir", () => abrir(c.id), "compacto");
    abrirCotizacion.setAttribute("aria-label", "Abrir " + c.referencia);
    acciones.append(abrirCotizacion);
    fila.append(cliente, texto("td", c.referencia, "referencia-tabla"), estadoCelda, texto("td", fecha(fechaVencimiento(c.fecha, c.vigencia))),
      texto("td", moneda(importes(c).total, c.moneda), "importe-tabla"), acciones);
    return fila;
  }));
  $("sin-cotizaciones").hidden = visibles.length !== 0;
  $("sin-cotizaciones").textContent = cotizaciones.length ? "No hay propuestas que coincidan con la búsqueda." : "Crea tu primera cotización.";
}

function actual() {
  return estado.cotizaciones.find((c) => c.id === cotizacionId);
}

function valorCampo(cotizacion, nombre) {
  const [raiz, clave] = nombre.split(".");
  return clave ? cotizacion[raiz][clave] : cotizacion[raiz];
}

function cargarEditor(cotizacion) {
  for (const campo of campos) editor.elements.namedItem(campo).value = valorCampo(cotizacion, campo);
  editor.elements.referencia.setCustomValidity("");
  partidas.replaceChildren(...cotizacion.partidas.map(nodoPartida));
  const editable = cotizacion.estado === "borrador";
  $("datos-editables").disabled = !editable;
  $("titulo-editor").textContent = cotizacion.referencia;
  etiquetaEstado(cotizacion, $("estado-editor"));
  $("descripcion-editor").textContent = cotizacion.ejemplo ? "Cotización de ejemplo con datos ficticios." :
    editable ? "Los cambios se guardan en este navegador." : "La propuesta está cerrada para edición. Puedes duplicarla para preparar una revisión.";
  opcionesRapidas();
  actualizarPartidas();
  dibujarDocumento(cotizacion);
  dibujarSeguimiento(cotizacion);
  $("guardado").textContent = "";
}

function abrir(id) {
  cotizacionId = id;
  mensaje("");
  cargarEditor(actual());
  irA("editor");
}

function nueva(origen) {
  try {
    const cotizacion = crearCotizacion(estado, { origen });
    persistir();
    abrir(cotizacion.id);
  } catch (error) {
    mensaje(error.message);
  }
}

function nodoPartida(partida) {
  const fila = $("partida-template").content.cloneNode(true);
  for (const input of fila.querySelectorAll("[data-field]")) input.value = partida[input.dataset.field];
  return fila;
}

function actualizarPartidas() {
  const filas = [...partidas.children];
  for (const [i, fila] of filas.entries()) {
    fila.querySelector("legend").textContent = "Partida " + (i + 1);
    const quitar = fila.querySelector(".quitar");
    quitar.disabled = filas.length === 1;
    quitar.setAttribute("aria-label", "Quitar partida " + (i + 1));
  }
  $("agregar").disabled = filas.length >= MAX_PARTIDAS;
}

function opcionesRapidas() {
  $("elegir-cliente").replaceChildren(new Option("Seleccionar cliente", ""), ...estado.clientes.map((c) => new Option(c.nombre, c.id)));
  const disponibles = estado.catalogo.filter((s) => s.moneda === editor.elements.moneda.value);
  $("elegir-partida").replaceChildren(new Option(disponibles.length ? "Seleccionar servicio" : "Sin servicios en esta moneda", ""),
    ...disponibles.map((s) => new Option(s.descripcion + " · " + moneda(aCentavos(s.precio), s.moneda), s.id)));
}

function leerEditor() {
  const cotizacion = actual();
  const copia = { ...cotizacion, empresa: { ...cotizacion.empresa }, cliente: { ...cotizacion.cliente } };
  const nuevaReferencia = editor.elements.referencia.value.trim();
  const repetida = estado.cotizaciones.some((c) => c.id !== cotizacion.id && claveReferencia(c.referencia) === claveReferencia(nuevaReferencia));
  editor.elements.referencia.setCustomValidity(repetida ? "La referencia ya existe." : "");
  for (const nombre of campos) {
    const input = editor.elements.namedItem(nombre);
    const [raiz, clave] = nombre.split(".");
    if (nombre === "referencia" && (!nuevaReferencia || repetida)) continue;
    if (nombre === "fecha" && !fechaVencimiento(input.value, "1")) continue;
    if (clave) copia[raiz][clave] = input.value;
    else copia[raiz] = input.value;
  }
  copia.referencia = copia.referencia.trim();
  copia.partidas = [...partidas.children].map((fila) => Object.fromEntries([...fila.querySelectorAll("[data-field]")]
    .map((input) => [input.dataset.field, input.value])));
  copia.actualizado = new Date().toISOString();
  return copia;
}

function guardarEditor() {
  const cotizacion = actual();
  if (!cotizacion || cotizacion.estado !== "borrador") return;
  const copia = leerEditor();
  estado.cotizaciones[estado.cotizaciones.indexOf(cotizacion)] = copia;
  const guardada = persistir();
  $("guardado").textContent = guardada ? "Borrador guardado" : "Cambios en esta sesión";
  $("titulo-editor").textContent = copia.referencia;
  dibujarDocumento(copia);
}

function contacto(ficha) {
  return [ficha.identificacion, ficha.correo, ficha.telefono, ficha.direccion].filter(Boolean).join("\n");
}

function iniciales(nombre) {
  return nombre.trim().split(/\s+/).slice(0, 2).map((trozo) => Array.from(trozo)[0] || "").join("").toUpperCase();
}

function dibujarDocumento(c) {
  const calculo = importes(c);
  const total = (valor) => moneda(valor, c.moneda);
  const info = {
    iniciales: iniciales(c.empresa.nombre) || "CE", emisor: c.empresa.nombre || "Emisor", contacto: contacto(c.empresa),
    ref: c.referencia + (c.ejemplo ? " · Ejemplo" : ""), cliente: c.cliente.nombre || "Cliente por definir",
    "cliente-info": contacto(c.cliente), fecha: fecha(c.fecha), vigencia: fecha(fechaVencimiento(c.fecha, c.vigencia)), notas: c.notas,
  };
  for (const [id, valor] of Object.entries(info)) $("p-" + id).textContent = valor;
  $("papel").style.setProperty("--papel-acento", c.empresa.color);
  for (const campo of ["subtotal", "descuento", "impuesto", "total", "anticipo", "saldo"]) {
    $("p-" + campo).textContent = total(calculo[campo]);
  }
  $("fila-anticipo").hidden = calculo.anticipo === 0;
  $("fila-saldo").hidden = calculo.anticipo === 0;
  $("seccion-notas").hidden = !c.notas.trim();
  $("p-partidas").replaceChildren(...c.partidas.map((item, i) => {
    const fila = document.createElement("tr");
    const cantidad = Number(item.cantidad) || 0;
    fila.append(texto("td", item.descripcion || "Por describir"), texto("td", new Intl.NumberFormat("es").format(cantidad)),
      texto("td", total(aCentavos(item.precio))), texto("td", total(calculo.importes[i])));
    return fila;
  }));
}

function dibujarSeguimiento(c) {
  const explicaciones = {
    borrador: "Cuando compartas el PDF, marca el envío para guardar la versión que recibió el cliente.",
    enviada: "Registra aquí la respuesta que te dio el cliente.",
    aceptada: "Aceptación registrada. El documento original sigue disponible.",
    rechazada: "Rechazo registrado. Duplica la propuesta si quieres preparar otra versión.",
  };
  $("ayuda-estado").textContent = explicaciones[c.estado];
  $("eliminar-cotizacion").hidden = c.estado !== "borrador";
  const acciones = {
    borrador: [["Marcar como enviada", "enviada", "principal"]],
    enviada: [["Registrar aceptación", "aceptada", "principal"], ["Registrar rechazo", "rechazada", ""]],
  };
  $("acciones-estado").replaceChildren(...(acciones[c.estado] || []).map(([etiqueta, siguiente, clase]) =>
    boton(etiqueta, () => registrar(siguiente), clase)));
  $("historial").replaceChildren(...c.historial.map((h) => texto("li", ESTADOS[h.estado] + " · " + fecha(h.fecha))));
  $("historial").hidden = !c.historial.length;
}

function confirmar(titulo, detalle, confirmarTexto) {
  const dialogo = $("dialogo");
  $("titulo-dialogo").textContent = titulo;
  $("texto-dialogo").textContent = detalle;
  $("resumen-copiable").hidden = true;
  $("confirmar-dialogo").hidden = false;
  $("confirmar-dialogo").textContent = confirmarTexto;
  dialogo.returnValue = "";
  return new Promise((resolver) => {
    dialogo.addEventListener("close", () => resolver(dialogo.returnValue === "confirmar"), { once: true });
    dialogo.showModal();
  });
}

function formularioCompleto() {
  const c = actual();
  if (c.estado === "borrador") guardarEditor();
  if (!editor.reportValidity()) return false;
  if (!cotizacionCompleta(actual())) {
    $("guardado").textContent = "Completa los nombres, las fechas y los importes de la propuesta.";
    return false;
  }
  return true;
}

async function registrar(siguiente) {
  if (siguiente === "enviada" && !formularioCompleto()) return;
  const c = actual();
  if (siguiente === "enviada" && !await confirmar("Registrar envío", "La propuesta quedará como copia fija. Para hacer cambios más adelante, puedes crear una revisión con Duplicar.", "Registrar envío")) return;
  try {
    const actualizada = cambiarEstado(c, siguiente);
    estado.cotizaciones[estado.cotizaciones.indexOf(c)] = actualizada;
    persistir();
    cargarEditor(actualizada);
    $("acciones-estado").querySelector("button")?.focus();
  } catch (error) {
    $("guardado").textContent = error.message;
  }
}

function resumenCompartible(c) {
  const calculo = importes(c);
  const redactado = [
    "Cotización " + c.referencia, c.empresa.nombre, "Preparada para " + c.cliente.nombre,
    "Válida hasta " + fecha(fechaVencimiento(c.fecha, c.vigencia)),
    ...c.partidas.map((p) => p.cantidad + " × " + p.descripcion),
    "Total " + moneda(calculo.total, c.moneda),
  ];
  if (calculo.anticipo) redactado.push("Anticipo " + moneda(calculo.anticipo, c.moneda), "Saldo " + moneda(calculo.saldo, c.moneda));
  return redactado.join("\n");
}

async function copiar() {
  if (!formularioCompleto()) return;
  const resumen = resumenCompartible(actual());
  try {
    await navigator.clipboard.writeText(resumen);
    $("guardado").textContent = "Resumen copiado.";
  } catch {
    $("titulo-dialogo").textContent = "Resumen de la cotización";
    $("texto-dialogo").textContent = "Selecciona y copia el texto.";
    $("resumen-copiable").value = resumen;
    $("resumen-copiable").hidden = false;
    $("confirmar-dialogo").hidden = true;
    $("dialogo").showModal();
    $("resumen-copiable").select();
  }
}

function agregarPartida(item, enfocar = true) {
  if (partidas.children.length >= MAX_PARTIDAS) return;
  partidas.append(nodoPartida(item));
  actualizarPartidas();
  guardarEditor();
  if (enfocar) partidas.lastElementChild.querySelector("input").focus();
}

function guardarEnDirectorio(ficha, id) {
  const anterior = id && estado.clientes.find((c) => c.id === id);
  if (!anterior && estado.clientes.length >= MAX_FICHAS) return false;
  const cliente = { id: anterior?.id || crypto.randomUUID(), ...ficha };
  if (anterior) estado.clientes[estado.clientes.indexOf(anterior)] = cliente;
  else estado.clientes.push(cliente);
  return true;
}

function fichaValores(formulario) {
  return Object.fromEntries([...new FormData(formulario)].map(([nombre, valor]) => [nombre, valor.trim()]));
}

function actualizarFichas(tipo) {
  const esCliente = tipo === "clientes";
  const items = estado[tipo].slice().sort((a, b) => (a.nombre || a.descripcion).localeCompare(b.nombre || b.descripcion, "es"));
  $("sin-" + tipo).hidden = Boolean(items.length);
  $("lista-" + tipo).replaceChildren(...items.map((ficha) => {
    const fila = document.createElement("li");
    const resumen = document.createElement("div");
    resumen.append(texto("strong", esCliente ? ficha.nombre : ficha.descripcion));
    const detalle = esCliente ? [ficha.correo, ficha.telefono].filter(Boolean).join(" · ") : moneda(aCentavos(ficha.precio), ficha.moneda);
    if (detalle) resumen.append(texto("p", detalle));
    const acciones = document.createElement("div");
    acciones.className = "acciones menores";
    acciones.append(boton("Editar", () => editarFicha(tipo, ficha), "compacto"),
      boton("Eliminar", () => eliminarFicha(tipo, ficha), "texto peligro"));
    fila.append(resumen, acciones);
    return fila;
  }));
}

function editarFicha(tipo, ficha) {
  const esCliente = tipo === "clientes";
  if (esCliente) clienteId = ficha.id;
  else servicioId = ficha.id;
  const form = $(esCliente ? "form-cliente" : "form-catalogo");
  for (const [clave, valor] of Object.entries(ficha)) {
    const campo = form.elements.namedItem(clave);
    if (campo) campo.value = valor;
  }
  $(esCliente ? "titulo-ficha-cliente" : "titulo-ficha-catalogo").textContent = esCliente ? "Editar cliente" : "Editar servicio";
  $(esCliente ? "cancelar-cliente" : "cancelar-catalogo").hidden = false;
  form.querySelector("input").focus();
}

async function eliminarFicha(tipo, ficha) {
  if (!await confirmar("Eliminar " + (tipo === "clientes" ? "cliente" : "servicio"), ficha.nombre || ficha.descripcion, "Eliminar")) return;
  estado[tipo] = estado[tipo].filter((x) => x.id !== ficha.id);
  const esCliente = tipo === "clientes";
  if ((esCliente ? clienteId : servicioId) === ficha.id) $(esCliente ? "form-cliente" : "form-catalogo").reset();
  persistir();
  actualizarFichas(tipo);
  mensaje("Registro eliminado.");
}

for (const id of ["moneda-catalogo", "moneda-cotizacion"]) $(id).replaceChildren(...MONEDAS.map((codigo) => new Option(codigo, codigo)));
for (const control of document.querySelectorAll("[data-ver]")) control.addEventListener("click", () => {
  mensaje("");
  irA(control.dataset.ver);
});
$("busqueda").addEventListener("input", actualizarLista);
$("filtro").addEventListener("change", actualizarLista);
$("nueva").addEventListener("click", () => nueva());
$("duplicar").addEventListener("click", () => nueva(actual()));
$("copiar-resumen").addEventListener("click", copiar);
$("imprimir").addEventListener("click", () => {
  if (formularioCompleto()) window.print();
});
editor.addEventListener("submit", (evento) => evento.preventDefault());
editor.addEventListener("input", guardarEditor);
editor.elements.moneda.addEventListener("change", opcionesRapidas);
$("agregar").addEventListener("click", () => agregarPartida(PARTIDA_VACIA));
partidas.addEventListener("click", (evento) => {
  const control = evento.target.closest(".quitar");
  if (!control || partidas.children.length === 1) return;
  control.closest("fieldset").remove();
  actualizarPartidas();
  guardarEditor();
  $("agregar").focus();
});
$("elegir-partida").addEventListener("change", (evento) => {
  const servicio = estado.catalogo.find((item) => item.id === evento.target.value);
  if (servicio) {
    const ultima = partidas.lastElementChild;
    if (partidas.children.length === 1 && !ultima.querySelector('[data-field="descripcion"]').value && !ultima.querySelector('[data-field="precio"]').value) {
      ultima.querySelector('[data-field="descripcion"]').value = servicio.descripcion;
      ultima.querySelector('[data-field="precio"]').value = servicio.precio;
      guardarEditor();
    } else agregarPartida({ descripcion: servicio.descripcion, precio: servicio.precio, cantidad: "1" });
  }
  evento.target.value = "";
});
$("aplicar-negocio").addEventListener("click", () => {
  if (!estado.empresa.nombre) {
    $("guardado").textContent = "Guarda una ficha en Mi negocio para reutilizar estos datos.";
    return;
  }
  const c = actual();
  c.empresa.color = estado.empresa.color;
  for (const [clave, valor] of Object.entries(estado.empresa)) {
    const input = editor.elements.namedItem("empresa." + clave);
    if (input) input.value = valor;
  }
  guardarEditor();
});
$("elegir-cliente").addEventListener("change", (evento) => {
  const cliente = estado.clientes.find((c) => c.id === evento.target.value);
  if (!cliente) return;
  for (const [clave, valor] of Object.entries(cliente)) {
    const input = editor.elements.namedItem("cliente." + clave);
    if (input) input.value = valor;
  }
  guardarEditor();
  evento.target.value = "";
});
$("guardar-cliente").addEventListener("click", () => {
  const c = actual().cliente;
  if (!c.nombre.trim() || !editor.elements.namedItem("cliente.correo").reportValidity()) {
    $("guardado").textContent = "Completa el nombre y revisa el correo del cliente.";
    return;
  }
  const anterior = estado.clientes.find((item) => claveReferencia(item.nombre) === claveReferencia(c.nombre)
    && claveReferencia(item.correo) === claveReferencia(c.correo));
  if (!guardarEnDirectorio(c, anterior?.id)) {
    $("guardado").textContent = "Alcanzaste el límite de clientes.";
    return;
  }
  const guardado = persistir();
  opcionesRapidas();
  $("guardado").textContent = guardado ? "Cliente guardado en el directorio." : "Cliente agregado a esta sesión.";
});
$("eliminar-cotizacion").addEventListener("click", async () => {
  const c = actual();
  if (c.estado !== "borrador" || !await confirmar("Eliminar borrador", "Se quitará la cotización " + c.referencia + " de este espacio de trabajo.", "Eliminar")) return;
  estado.cotizaciones = estado.cotizaciones.filter((item) => item.id !== c.id);
  persistir();
  irA("lista");
  mensaje("Borrador eliminado.");
});

$("form-cliente").addEventListener("reset", () => {
  clienteId = undefined;
  $("titulo-ficha-cliente").textContent = "Nuevo cliente";
  $("cancelar-cliente").hidden = true;
});
$("form-cliente").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const ficha = fichaValores(evento.target);
  if (!ficha.nombre) return mensaje("Escribe el nombre del cliente.");
  if (!guardarEnDirectorio(ficha, clienteId)) return mensaje("Alcanzaste el límite de clientes.");
  const guardado = persistir();
  evento.target.reset();
  actualizarFichas("clientes");
  mensaje(guardado ? "Cliente guardado." : "Cliente agregado a esta sesión.");
});
$("form-catalogo").addEventListener("reset", () => {
  servicioId = undefined;
  $("titulo-ficha-catalogo").textContent = "Nuevo servicio";
  $("cancelar-catalogo").hidden = true;
});
$("form-catalogo").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const ficha = fichaValores(evento.target);
  const anterior = estado.catalogo.find((s) => s.id === servicioId);
  if (!ficha.descripcion) return mensaje("Escribe el nombre del servicio.");
  if (!anterior && estado.catalogo.length >= MAX_FICHAS) return mensaje("Alcanzaste el límite de servicios.");
  const servicio = { id: anterior?.id || crypto.randomUUID(), ...ficha };
  if (anterior) estado.catalogo[estado.catalogo.indexOf(anterior)] = servicio;
  else estado.catalogo.push(servicio);
  const guardado = persistir();
  evento.target.reset();
  actualizarFichas("catalogo");
  mensaje(guardado ? "Servicio guardado." : "Servicio agregado a esta sesión.");
});
$("form-negocio").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const ficha = fichaValores(evento.target);
  if (!ficha.nombre) return mensaje("Escribe el nombre del negocio.");
  estado.empresa = ficha;
  const guardado = persistir();
  mensaje(guardado ? "Ficha de negocio guardada." : "Ficha actualizada durante esta sesión.");
});
$("exportar").addEventListener("click", () => {
  const contenido = JSON.stringify(estado, null, 2);
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: "application/json" }));
  enlace.download = "cotiza-estudio-" + new Date().toISOString().slice(0, 10) + ".json";
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1500);
});
$("elegir-importacion").addEventListener("click", () => $("importar").click());
$("quitar-ejemplos").addEventListener("click", async () => {
  const hayEjemplos = estado.cotizaciones.some((item) => item.ejemplo);
  if (!hayEjemplos || !await confirmar("Quitar ejemplos", "Se retirarán las propuestas marcadas como ejemplo.", "Quitar ejemplos")) return;
  estado.cotizaciones = estado.cotizaciones.filter((item) => !item.ejemplo);
  const guardado = persistir();
  $("quitar-ejemplos").hidden = true;
  mensaje(guardado ? "Ejemplos retirados." : "Ejemplos retirados durante esta sesión.");
});
$("importar").addEventListener("change", async (evento) => {
  const archivo = evento.target.files[0];
  evento.target.value = "";
  if (!archivo) return;
  try {
    if (archivo.size > 20 * 1024 * 1024) throw new Error("La copia supera el límite de 20 MB.");
    const copia = normalizarEstado(JSON.parse(await archivo.text()));
    if (!await confirmar("Importar copia", "Se reemplazarán las cotizaciones y fichas de este navegador por las de la copia importada.", "Importar copia")) return;
    estado = copia;
    cotizacionId = clienteId = servicioId = undefined;
    $("form-cliente").reset();
    $("form-catalogo").reset();
    $("busqueda").value = $("filtro").value = "";
    const guardado = persistir({ reemplazar: true });
    irA("lista");
    mensaje(guardado ? "Copia restaurada." : "Copia abierta en esta sesión.");
  } catch (error) {
    mensaje(error instanceof SyntaxError ? "El archivo no contiene JSON válido." : error.message);
  }
});

if (datosGuardados === null) persistir();
irA("lista", false);
