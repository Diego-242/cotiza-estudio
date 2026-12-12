# Cotiza Estudio

Espacio de trabajo para preparar propuestas de servicios, reutilizar fichas y llevar el seguimiento hasta la respuesta del cliente.

[Abrir el espacio de trabajo](https://diego-santacruz-portafolio.ruralgull3.chatgpt.site/demos/cotiza-estudio/)

## Flujo de trabajo

1. Abre **Mi negocio** y guarda el nombre comercial, contacto y color de tus documentos. Añade clientes y servicios recurrentes en sus propias secciones.
2. Crea una cotización, elige un cliente y agrega partidas manuales o del catálogo en la moneda elegida. Puedes usar cantidades fraccionarias para horas y aplicar descuento, impuesto o anticipo.
3. Revisa el documento y usa **Imprimir / guardar PDF** para compartirlo. El resumen también se puede copiar como texto.
4. Usa **Marcar como enviada** después de compartir la propuesta. Registra la aceptación o el rechazo cuando tengas respuesta. Las propuestas enviadas quedan bloqueadas para edición y **Duplicar** abre un nuevo borrador numerado.
5. Usa la búsqueda y los filtros para encontrar propuestas. Los importes aprobados se agrupan por moneda. Desde **Mi negocio** puedes retirar la cotización ficticia de práctica.

## Datos y copias

El espacio se ejecuta en un navegador y conserva los datos mediante almacenamiento local. En **Mi negocio** puedes exportar la base en JSON. Importar una copia validada reemplaza el espacio tras confirmar. Si abres el sitio en el mismo navegador donde usaste la versión anterior, se recupera el borrador v1.

El flujo está pensado para una persona por espacio de navegador. El envío, la aceptación y los cobros se registran manualmente. La salida PDF usa el diálogo de impresión del navegador.

## Ejecutar en local

Con Node.js 22 o reciente, inicia un servidor estático desde esta carpeta y abre `http://localhost:4173`.

```sh
npx http-server . -p 4173
node --test pruebas.mjs
```

`modelo.mjs` guarda el formato de las copias, la migración y el flujo de estados. `calculo.mjs` redondea los importes a centavos y admite cantidades fraccionarias. `app.mjs` conecta estas reglas con la interfaz. El documento y el panel administrativo tienen estilos propios para pantalla e impresión.

Desarrollado con apoyo de IA para el portafolio de Diego Santacruz.
