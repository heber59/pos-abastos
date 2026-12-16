# HU-04 · Catálogo de tres columnas en Ventas

2026-12-16 · codex/ventas-tres-columnas desde main. Sustituye el umbral y la cuadrícula adaptable de la decisión de ventas en dos pasos.

Con menos de seis productos se reserva la tercera columna para cliente y cobro cuando el área de trabajo dispone de al menos 720 px. Por debajo de ese ancho, o desde seis productos, la selección abre el formulario con regreso al catálogo. El espacio se mide después de descontar el menú y la cabecera. Las fotos conservan su proporción.

Seis productos se distribuyen en dos filas de tres. De siete a nueve se usan tres filas. A partir de diez, flechas de página mantienen un máximo de nueve tarjetas por vista y el regreso conserva la página. Esta paginación se aplica al catálogo recibido en caja.

Coordinación leyó AGENTS.md, flow.md y pos-desarrollo. Se ejecutaron las 18 pruebas web con Bun y se reconstruyó la demo local. Pendiente revisión humana y tablet física.
QA independiente según pos-revision confirmó la cuadrícula en Chrome a 1024 y 1920 px con menú abierto y cerrado, en pantalla completa y normal. Al volver de Mango se conservó la segunda página. En simulación aislada se probaron cuatro, cinco y seis productos e imágenes de 1254 px sin desbordes. No se registraron ventas.
