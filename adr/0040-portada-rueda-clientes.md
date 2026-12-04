# 0040. Portada y rueda de clientes de AlPos Sistem

La portada presenta al equipo de dos personas y reserva una sección pública para clientes autorizados. La fuente `apps/web/src/features/public-clients/public-clients.js` acepta nombres y logos locales opcionales. Antes de agregar un cliente, confirma el nombre publicable y el permiso de uso de la marca. La lista inicial está vacía porque el repositorio carece de clientes confirmados para publicación.

La rueda dibuja una órbita en dos dimensiones con posición, escala, opacidad y superposición. La ventana recorta la trayectoria y la vuelta completa conserva la misma posición. Un botón permite pausar y reanudar. Con movimiento reducido o con un solo cliente se muestra una lista estática legible.

Se elimina la ayuda visible del campo Negocio y su referencia accesible. Se conserva su etiqueta opcional y la lógica de autenticación.

En Chrome con HTTPS y Compose aislado se verificaron la portada vacía y el formulario de ingreso. Dos y tres tarjetas ficticias probaron el recorte, la vuelta continua, la pausa por teclado y la vista estática con movimiento reducido. A 360, 768 y 1280 px no hubo desplazamiento horizontal. La revisión UX llevó a ajustar la separación de dos tarjetas y la opacidad de los nombres.
