# HU-04 · Selección de producto antes del cobro

2026-12-16 · codex/ventas-dos-pasos sobre codex/menu-resumen (#100).

Con más de seis productos disponibles, Ventas dedica el espacio de trabajo al catálogo y abre el formulario al seleccionar una tarjeta. El botón de regreso devuelve el foco a la tarjeta. Al cambiar de producto se conservan los datos de cliente y se limpian cantidad, precio y comprobante. Se impide cambiar de producto durante un cobro o un reintento ambiguo. Con hasta seis productos continúa la distribución previa.

El catálogo aprovecha la altura dinámica y el ancho disponible descontando la navegación. Ajusta columnas al tamaño medido y permite desplazamiento interno si no caben tarjetas legibles. La primera revisión detectó 101 px de desplazamiento en móvil por los controles del menú cerrado. Se trasladaron a la fila del título.

Coordinación y revisión independiente leyeron AGENTS.md y flow.md y aplicaron pos-desarrollo y pos-revision respectivamente. Se reconstruyó la demo local en 3410. Pasaron 17 pruebas web. La selección del último producto, el regreso y su reapertura se probaron sin confirmar cobros. Pendiente revisión humana y prueba en tablet física.
QA final en Chrome a pantalla completa con menú contraído. Diez productos sin desplazamiento en 1920×1080, 1024×768 y 360×768 con cinco, cuatro y dos columnas respectivamente.
