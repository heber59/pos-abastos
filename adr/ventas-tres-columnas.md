# HU-04 · Catálogo de tres columnas en Ventas

2026-12-16 · codex/ventas-tres-columnas desde main. Sustituye el umbral y la cuadrícula adaptable de la decisión de ventas en dos pasos.

Con menos de seis productos se reserva la tercera columna para cliente y cobro cuando el área de trabajo dispone de al menos 720 px. Por debajo de ese ancho, o desde seis productos, la selección abre el formulario con regreso al catálogo. El espacio se mide después de descontar el menú y la cabecera. Las fotos conservan su proporción.

Seis productos se distribuyen en dos filas de tres. De siete a nueve se usan tres filas. A partir de diez, flechas de página mantienen un máximo de nueve tarjetas por vista y el regreso conserva la página. Esta paginación se aplica al catálogo recibido en caja.

Coordinación leyó AGENTS.md, flow.md y pos-desarrollo. Se ejecutaron las 18 pruebas web con Bun y se reconstruyó la demo local. Pendiente revisión humana y tablet física.
QA independiente según pos-revision confirmó la cuadrícula en Chrome a 1024 y 1920 px con menú abierto y cerrado, en pantalla completa y normal. Al volver de Mango se conservó la segunda página. En simulación aislada se probaron cuatro, cinco y seis productos e imágenes de 1254 px sin desbordes. No se registraron ventas.

## Ajuste de HU-04 · Cliente y cobro en la primera fila

PR #106, codex/cliente-cuarto-espacio. Tras la revisión del usuario se mueve Cliente del cuarto al tercer espacio y se mantiene el catálogo visible durante el cobro con uno a cinco productos. El panel agrupa los campos por parejas y se amplía si aparecen campos adicionales. Por debajo de 720 px disponibles el formulario pasa debajo de las tarjetas en la misma vista. Desde seis productos se conserva el flujo separado.

Se corrigió una condición JSX del botón de regreso detectada al compilar. Coordinación aplicó pos-desarrollo y QA independiente pos-revision conforme a AGENTS.md y flow.md.
Pasaron 18 pruebas web. Chrome a 1024×768 y 1920×1080 con dos y cinco productos simulados mantuvo la cuadrícula y mostró todo el formulario de efectivo hasta Confirmar cobro sin desplazamiento interno en el ajuste final. Con seis se comprobó el flujo separado. No se guardaron ventas. Pendiente tablet física.
El formulario distribuye el alto libre entre campos y sitúa Confirmar cobro al pie. QA con CSS local inyectado en Chrome y cinco productos simulados, efectivo, sin scroll a 1920×930 y 1024×768. Quedan 20 y 10 px de relleno respectivamente. Pasaron las 18 pruebas web. Pendiente revisión humana.
