# HU-04 · Cancelar una venta errónea desde el recibo

2026-12-16 · codex/cancelar-venta sobre codex/ventas-dos-pasos (#101). Revisión humana pendiente.

## Decisiones

- El administrador puede cancelar ventas de cualquier fecha en su negocio. Un vendedor con permiso de ventas solo puede cancelar las propias del día en Bogotá. La API comprueba fecha y actor de la salida de inventario.
- La venta puede ser rápida o tener cliente. Se permite un pago inicial parcial con deuda. Se bloquea la cancelación tras un abono posterior, devolución o pérdida. La vista exige confirmar que todos los productos están en el negocio. El motivo es obligatorio y se limita a 500 caracteres.
- La migración 040 conserva la venta original y agrega una cancelación inmutable por negocio y venta. El mismo bloqueo de fila que usan los abonos y las devoluciones serializa los cambios. La vista de stock compensa las salidas. Saldo y valor neto quedan en cero y la venta deja de contarse como ingreso. Si hay productos archivados se deben restaurar antes de reincorporar existencias.
- Historial marca el original y registra un evento separado con usuario, fecha, referencia y motivo. El recibo pierde las acciones de entrega y queda marcado como cancelado. La aplicación no devuelve dinero al cliente ni revoca copias ya enviadas.

## Verificación

Coordinación y desarrollo leyeron AGENTS.md, flow.md y pos-desarrollo. La revisión independiente sigue pos-revision. Se actualizó la prueba del contrato HTTP para incluir el estado de cancelación. Pruebas en PostgreSQL temporal con ventas sintéticas y demo local en 3410. Sin cambios en producción.
QA verificó en Chrome el formulario y filtro de cancelaciones sin confirmar operaciones en la demo. Se reforzó la validación de la casilla de inventario en la API tras su observación. Pasaron 43 pruebas de API, 20 PostgreSQL y 17 web. Se comprobaron solicitud concurrente duplicada, venta de ayer, permisos, aislamiento, saldo parcial y bloqueos por ajustes posteriores. Revisión humana y tablet física pendientes.
