# Navegación, saldos y productos de temporada

2026-12-16 · codex/menu-resumen sobre codex/perfil-foto (#99). Revisión humana pendiente.

## Criterios

- Menú y pantalla completa. Contraer se ubica antes del perfil. El icono para salir queda en la barra lateral. Si el dispositivo bloquea la pantalla completa nativa, la aplicación puede ocultar su propia cabecera.
- Historial filtra al cambiar actividad y día, con una espera de 350 ms en texto. Devoluciones tiene una ruta propia y abre la sección del recibo. La redirección anterior confundía las dos pantallas. El enlace de ventas del resumen mantiene la pestaña. Se redujeron instrucciones en caja y recibos.
- Directorios con cinco registros y hasta cinco números y flechas. Clientes y vendedores conservan la API de cursor anterior. Proveedores pagina el directorio disponible.
- HU-01. La migración 039 permite suspender ventas y mantener el inventario del producto. Se conserva el retiro reversible por separado. La API valida el estado al vender.
- Traslados se ofrece desde una bodega con tienda vinculada y autorización administrativa activa en ambas. Perfil da acceso a la vinculación de negocios. Se conserva la validación transaccional del traslado.
- Resumen suma deudas pendientes y cobros de ventas a crédito y préstamos, marca vencimientos del día en Bogotá y presenta como desperdicio el importe informativo de pérdidas registrado en devoluciones del día.

## Integración

Coordinación revisó AGENTS.md, flow.md, pos-desarrollo y pos-revision. Se repartieron catálogo, directorios y métricas. El agente de catálogo se interrumpió tras implementar la vista. Coordinación comprobó la integración y las pruebas de suspensión y reactivación.

Docker Compose local en 3410. Pasaron 43 pruebas API, 20 de integración con PostgreSQL temporal y 15 web. Se verificaron también los permisos de traslado, la paginación, la suspensión con existencias y los saldos. Falta la prueba en tablet física. No se desplegó en producción.
QA independiente con pos-revision confirmó en Chrome Clientes a 1904×1079 y 1024×768 sin desplazamiento sobrante. Suspendió y reactivó un producto de prueba. Al filtrar y limpiar siguió activa la pantalla completa. Se corrigió el segundo toque y un desfase de 73 px al abrir devoluciones. La repetición confirmó título y primer selector visibles. No se guardaron devoluciones.
Ajuste de cabeceras en el PR #100. Los enlaces de título se alinean al extremo derecho con una flecha y pueden bajar de línea. Pasaron 15 pruebas web y QA independiente verificó Préstamos, Cartera, Proveedores e Inventario en Chrome a 360 y 1024 px sin solapamientos.
Ajuste visual de Ventas en pantalla completa, textos de Productos, espacio en Proveedores y eliminación del alta duplicada en Resumen. Pasaron las 15 pruebas web. QA independiente en Chrome con menú contraído midió áreas de imagen de 405×304, 291×218 y 131×98 px en anchos 1920, 1024 y 360 sin solapamientos. La demo mostró iniciales. Se verificaron 20 px de separación antes del listado.
