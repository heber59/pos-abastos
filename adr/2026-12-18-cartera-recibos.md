# HU-04, HU-05 y HU-07 · Cartera y recibos

18 de diciembre de 2026. Desarrollo sobre codex/guia-acceso, integración a cargo de coordinación.

El historial conserva el día de la operación y permite encontrar créditos en ambos filtros. Los eventos de sesión permanecen almacenados y se excluyen de la consulta. El recibo de venta lee abonos y saldo de la misma instantánea SQL para pantalla, impresión, PDF y correo. La compra permite enviar al proveedor vinculado. La migración 046 asigna un consecutivo global por tipo de documento, reiniciable tras 16 nueves. Puede haber saltos. Se preservan las claves de reintento.

Pasaron node --test apps/api/test/receipt-statement.test.cjs y las cuatro pruebas web de receipt-pdf.test.mjs. El ejemplo registra 2.000 de 5.000 y muestra saldo de 3.000. La compilación concurrente señaló cambios de permisos aún en curso. Pendientes del evaluador y UX la compilación conjunta, integración PostgreSQL con rol restringido, correo real controlado, pruebas de dispositivos y revisión humana. Docker Desktop sin motor disponible.

Integración en codex/ventas-recibos. Evaluación HU-04 con PostgreSQL 19 y catalog-http-postgres aprobada. Dos productos con efectivo 3.000 y Bre-B 6.000, foto, rechazo de suma inválida y reintento sin duplicar. En crédito de 5.000, el correo de prueba muestra abono 2.000 y saldo 3.000. Pendientes UX móvil y revisión humana.
