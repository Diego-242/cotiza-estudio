export const CLAVE = "cotiza-estudio-v2";
export const CLAVE_ANTERIOR = "cotiza-estudio-v1";
export const MAX_PARTIDAS = 40;
export const MAX_COTIZACIONES = 250;
export const MAX_FICHAS = 150;
export const MONEDAS = ["USD", "EUR", "MXN", "COP", "PEN", "CLP"];
export const ESTADOS = Object.freeze({
  borrador: "Borrador", enviada: "Enviada", aceptada: "Aceptada", rechazada: "Rechazada", vencida: "Vencida",
});
export const EMPRESA_VACIA = { nombre: "", correo: "", telefono: "", direccion: "", identificacion: "", color: "#5747a6" };
export const CLIENTE_VACIO = { nombre: "", correo: "", telefono: "", identificacion: "" };
export const PARTIDA_VACIA = { descripcion: "", cantidad: "1", precio: "" };

export function fechaLocal(ahora = new Date()) {
  return [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()].map((valor) => String(valor).padStart(2, "0")).join("-");
}

function fechaValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

export function fechaVencimiento(fecha, dias) {
  if (!fechaValida(fecha) || !Number.isInteger(Number(dias)) || Number(dias) < 1 || Number(dias) > 365) return "";
  const final = new Date(`${fecha}T00:00:00Z`);
  final.setUTCDate(final.getUTCDate() + Number(dias));
  return final.toISOString().slice(0, 10);
}

export function estadoVisible(cotizacion, hoy = fechaLocal()) {
  const vencimiento = fechaVencimiento(cotizacion.fecha, cotizacion.vigencia);
  if (cotizacion.estado === "enviada" && vencimiento && vencimiento < hoy) return "vencida";
  return cotizacion.estado;
}

export function cambiarEstado(cotizacion, siguiente, ahora = new Date()) {
  if (cotizacion.estado === "borrador" && siguiente === "enviada") {
    if (!cotizacionCompleta(cotizacion)) throw new Error("Completa los datos y las partidas antes de marcar el envío.");
  } else if (cotizacion.estado !== "enviada" || !["aceptada", "rechazada"].includes(siguiente)) {
    throw new Error("Ese cambio de estado no está disponible.");
  }
  return { ...cotizacion, estado: siguiente, actualizado: ahora.toISOString(), historial: [...cotizacion.historial, { estado: siguiente, fecha: ahora.toISOString() }] };
}

const texto = (valor, limite) => typeof valor === "string" ? valor.slice(0, limite) : "";
const decimal = (valor) => texto(valor, 12);
const idValido = (id) => typeof id === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(id);
const sello = (valor) => typeof valor === "string" && Number.isFinite(new Date(valor).getTime()) ? new Date(valor).toISOString() : "";

function normalizarEmpresa(empresa) {
  return { nombre: texto(empresa?.nombre, 100), correo: texto(empresa?.correo, 160), telefono: texto(empresa?.telefono, 40),
    direccion: texto(empresa?.direccion, 180), identificacion: texto(empresa?.identificacion, 40),
    color: /^(#[0-9a-f]{6})$/i.test(empresa?.color) ? empresa.color : EMPRESA_VACIA.color };
}

function normalizarCliente(cliente) {
  return { nombre: texto(cliente?.nombre, 100), correo: texto(cliente?.correo, 160),
    telefono: texto(cliente?.telefono, 40), identificacion: texto(cliente?.identificacion, 40) };
}

function normalizarPartida(partida) {
  return { descripcion: texto(partida?.descripcion, 200), cantidad: decimal(partida?.cantidad), precio: decimal(partida?.precio) };
}

export function normalizarEstado(datos) {
  if (datos?.version !== 2 || typeof datos.empresa !== "object" || !datos.empresa
    || !Array.isArray(datos.cotizaciones) || !Array.isArray(datos.clientes) || !Array.isArray(datos.catalogo)
    || datos.cotizaciones.length > MAX_COTIZACIONES || datos.clientes.length > MAX_FICHAS || datos.catalogo.length > MAX_FICHAS) {
    throw new Error("El archivo no corresponde a una copia válida de Cotiza Estudio.");
  }
  for (const grupo of [datos.cotizaciones, datos.clientes, datos.catalogo]) {
    if (grupo.some((elemento) => !idValido(elemento?.id)) || new Set(grupo.map(({ id }) => id)).size !== grupo.length) {
      throw new Error("La copia contiene registros sin un identificador único.");
    }
  }
  const referencias = new Set();
  let ultima = 0;
  const cotizaciones = datos.cotizaciones.map((item) => {
    if (!Object.hasOwn(ESTADOS, item.estado) || item.estado === "vencida" || !Array.isArray(item.partidas)
      || item.partidas.length < 1 || item.partidas.length > MAX_PARTIDAS || !fechaValida(item.fecha)
      || typeof item.referencia !== "string" || !item.referencia.trim()) {
      throw new Error("La copia contiene cotizaciones incompletas o incompatibles.");
    }
    const referencia = texto(item.referencia, 40).trim();
    const clave = claveReferencia(referencia);
    if (referencias.has(clave)) throw new Error("La copia contiene referencias de cotización duplicadas.");
    referencias.add(clave);
    const secuencia = /^COT-(\d{1,8})$/i.exec(referencia);
    if (secuencia) ultima = Math.max(ultima, Number(secuencia[1]));
    const cotizacion = { id: item.id, referencia, fecha: item.fecha, vigencia: texto(item.vigencia, 3),
      moneda: MONEDAS.includes(item.moneda) ? item.moneda : "USD", empresa: normalizarEmpresa(item.empresa),
      cliente: normalizarCliente(item.cliente), partidas: item.partidas.map(normalizarPartida),
      descuento: decimal(item.descuento), impuesto: decimal(item.impuesto), anticipo: decimal(item.anticipo),
      notas: texto(item.notas, 1000), estado: item.estado, ejemplo: item.ejemplo === true,
      creado: sello(item.creado), actualizado: sello(item.actualizado),
      historial: Array.isArray(item.historial) ? item.historial.filter((entrada) => entrada && ["enviada", "aceptada", "rechazada"].includes(entrada.estado) && sello(entrada.fecha)).slice(0, 4).map(({ estado, fecha }) => ({ estado, fecha: sello(fecha) })) : [],
    };
    if (cotizacion.estado !== "borrador" && !cotizacionCompleta(cotizacion)) {
      throw new Error("La copia contiene una propuesta enviada con datos incompletos.");
    }
    return cotizacion;
  });
  const secuencia = Number.isSafeInteger(datos.secuencia) && datos.secuencia >= 1 && datos.secuencia <= 100000000 ? datos.secuencia : 1;
  return { version: 2, secuencia: Math.max(secuencia, ultima + 1), empresa: normalizarEmpresa(datos.empresa), cotizaciones,
    clientes: datos.clientes.map((item) => ({ id: item.id, ...normalizarCliente(item) })),
    catalogo: datos.catalogo.map((item) => ({ id: item.id, descripcion: texto(item.descripcion, 200), precio: decimal(item.precio),
      moneda: MONEDAS.includes(item.moneda) ? item.moneda : "USD" })),
  };
}

export function claveReferencia(valor) {
  return valor.trim().toLocaleLowerCase("es");
}

export function crearCotizacion(estado, { origen, ejemplo = false, ahora = new Date(), id = crypto.randomUUID() } = {}) {
  if (estado.cotizaciones.length >= MAX_COTIZACIONES) throw new Error("Exporta una copia y libera espacio antes de crear otra cotización.");
  let referencia;
  do {
    referencia = `COT-${String(estado.secuencia).padStart(3, "0")}`;
    estado.secuencia += 1;
  } while (estado.cotizaciones.some((item) => claveReferencia(item.referencia) === claveReferencia(referencia)));
  const base = { moneda: "USD", vigencia: "15", descuento: "0", impuesto: "0", anticipo: "0", notas: "",
    empresa: { ...estado.empresa }, cliente: { ...CLIENTE_VACIO }, partidas: [{ ...PARTIDA_VACIA }] };
  const copia = origen ? structuredClone(origen) : base;
  const fecha = fechaLocal(ahora);
  const creado = ahora.toISOString();
  const cotizacion = { ...copia, id, referencia, fecha, estado: "borrador", ejemplo, creado, actualizado: creado, historial: [] };
  estado.cotizaciones.unshift(cotizacion);
  return cotizacion;
}

export function estadoInicial(anterior, { ahora = new Date(), id = crypto.randomUUID() } = {}) {
  const estado = { version: 2, secuencia: 1, empresa: { ...EMPRESA_VACIA }, cotizaciones: [], clientes: [], catalogo: [] };
  if (Array.isArray(anterior?.partidas) && anterior.partidas.length && typeof anterior.emisor === "string" && typeof anterior.cliente === "string") {
    const empresa = normalizarEmpresa({ nombre: anterior.emisor });
    estado.empresa = empresa;
    const migrada = crearCotizacion(estado, { ahora, id, origen: {
      empresa, cliente: normalizarCliente({ nombre: anterior.cliente }), moneda: anterior.moneda,
      vigencia: anterior.vigencia, descuento: anterior.descuento, impuesto: anterior.impuesto, anticipo: "0",
      notas: anterior.notas, partidas: anterior.partidas.slice(0, MAX_PARTIDAS).map(normalizarPartida),
    } });
    if (fechaValida(anterior.fecha)) migrada.fecha = anterior.fecha;
    if (texto(anterior.referencia, 40).trim()) migrada.referencia = texto(anterior.referencia, 40).trim();
  } else {
    crearCotizacion(estado, { ahora, id, ejemplo: true, origen: {
      empresa: { ...EMPRESA_VACIA, nombre: "Estudio Horizonte", correo: "hola@example.com", identificacion: "EC-001 (ejemplo)" },
      cliente: { ...CLIENTE_VACIO, nombre: "Café Central", correo: "compras@example.com" },
      moneda: "USD", vigencia: "15", descuento: "5", impuesto: "0", anticipo: "40",
      notas: "Incluye una ronda de revisión y la entrega de los archivos finales.\nEl trabajo comienza tras confirmar el alcance y el anticipo.",
      partidas: [{ descripcion: "Diseño de página de inicio", cantidad: "1", precio: "280" }, { descripcion: "Ajustes y carga de contenido", cantidad: "2.5", precio: "36" }],
    } });
  }
  return normalizarEstado(estado);
}

function numeroValido(valor, min, max) {
  if (!/^(?:\d{1,5}(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(valor)) return false;
  const numero = Number(valor.replace(",", "."));
  return numero >= min && numero <= max;
}

export function cotizacionCompleta(cotizacion) {
  return Boolean(cotizacion.empresa.nombre.trim() && cotizacion.cliente.nombre.trim() && cotizacion.referencia.trim()
    && fechaVencimiento(cotizacion.fecha, cotizacion.vigencia) && cotizacion.partidas.length
    && cotizacion.partidas.every((item) => item.descripcion.trim() && numeroValido(item.cantidad, 0.01, 999.99) && numeroValido(item.precio, 0, 99999.99))
    && ["descuento", "impuesto", "anticipo"].every((campo) => numeroValido(cotizacion[campo], 0, 100)));
}
