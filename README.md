# Cotiza Estudio

Editor de propuestas para servicios profesionales con vista previa y diseño de impresión.

[Probar la demo](https://diego-santacruz-portafolio.ruralgull3.chatgpt.site/demos/cotiza-estudio/)

- Partidas editables con cantidad y precio en USD o EUR.
- Descuento sobre el subtotal e impuesto configurable sobre la base ajustada.
- Borrador local y salida mediante **Imprimir o guardar PDF**.

## Ejecutar

Abre un servidor estático en esta carpeta. Con Node.js instalado, puedes usar `npx http-server . -p 4173` y abrir `http://localhost:4173`.

```sh
node --test pruebas.mjs
```

## Diseño

`calculo.mjs` calcula importes en centavos. Prueba el ejemplo inicial, cambia una partida y guarda el documento mediante la impresora PDF del navegador.

Prototipo creado con apoyo de IA para el portafolio de Diego Santacruz.
