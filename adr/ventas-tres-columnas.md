# HU-04 · Catálogo de tres columnas en Ventas

2026-12-16 · codex/ventas-tres-columnas desde main. Sustituye el umbral y la cuadrícula adaptable de la decisión de ventas en dos pasos.

Con menos de seis productos se reserva la tercera columna para cliente y cobro cuando el área de trabajo dispone de al menos 720 px. Por debajo de ese ancho, o desde seis productos, la selección abre el formulario con regreso al catálogo. El espacio se mide después de descontar el menú y la cabecera. Las fotos conservan su proporción.

Seis productos se distribuyen en dos filas de tres. De siete a nueve se usan tres filas. A partir de diez, flechas de página mantienen un máximo de nueve tarjetas por vista y el regreso conserva la página. Esta paginación se aplica al catálogo recibido en caja.

Coordinación leyó AGENTS.md, flow.md y pos-desarrollo. Se ejecutaron las 18 pruebas web con Bun y se reconstruyó la demo local. Pendiente revisión humana y tablet física.
QA independiente según pos-revision confirmó la cuadrícula en Chrome a 1024 y 1920 px con menú abierto y cerrado, en pantalla completa y normal. Al volver de Mango se conservó la segunda página. En simulación aislada se probaron cuatro, cinco y seis productos e imágenes de 1254 px sin desbordes. No se registraron ventas.

## Ajuste de HU-04 · Cliente en el cuarto espacio

Rama codex/cliente-cuarto-espacio desde main. El catálogo de uno a seis productos mantiene dos filas de tres. Hasta cinco productos y con al menos 720 px disponibles, Cliente queda en la primera columna de la segunda fila. La selección abre el cobro aparte para evitar que un formulario largo estire la cuadrícula. En pantallas estrechas o desde seis productos se muestra Cliente al elegir la tarjeta. Continúa la paginación desde diez.

Coordinación revisó AGENTS.md, flow.md y pos-desarrollo. Pasaron las 18 pruebas web y se reconstruyó la demo local. Pendientes revisión humana y tablet física.
QA con pos-revision en Chrome a 1024×768 verificó tarjetas de 250×316 px con 2, 4, 5 y 6 productos simulados. Confirmó posición de Cliente, cobro y regreso sin desbordamiento. No se modificó el catálogo.
