# HU-03 y HU-04 · Carrito y contacto

2026-12-18 · Desarrollo en codex/guia-acceso, para integración por coordinación.

El catálogo siempre separa la selección de la captura. Cada producto conserva su presentación, cantidad y precio total al volver al catálogo. La venta se confirma con un cliente opcional y una sola referencia. La casilla combina efectivo con una transferencia y valida ambos importes en los reintentos. El soporte se captura por cámara. Clientes y Caja aceptan omitir correo y teléfono y permiten elegir un teléfono en navegadores compatibles.

En apps/web pasaron las nueve pruebas de node --test test/grid-columns.test.mjs test/values.test.mjs. Se comprobó la sintaxis de los componentes modificados con Babel y el tipado de API con tsc --noEmit.

Pendiente de evaluación independiente y UX móvil. Seleccionar dos productos de páginas diferentes, cobrar 1000 y 2000 con 500 en efectivo y 2500 por transferencia, comprobar foto, salidas y reintento en PostgreSQL. Verificar agenda en dispositivo compatible y creación sin correo.

Integración en codex/ventas-recibos. Evaluación HU-04 con PostgreSQL 19 y catalog-http-postgres aprobada. Dos productos con efectivo 3.000 y Bre-B 6.000, foto, rechazo de suma inválida y reintento sin duplicar. En crédito de 5.000, el correo de prueba muestra abono 2.000 y saldo 3.000. Pendientes UX móvil y revisión humana.
