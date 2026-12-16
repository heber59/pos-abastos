# HU-03, HU-04 y HU-05 · Operación desde tablet

## 2026-12-15 · codex/operacion-tablet sobre #91

Coordinación y desarrollo leyeron AGENTS.md, flow.md y pos-desarrollo. El equipo repartió Caja, perfil y [roadmap del operador](../HU/roadmap-operador.md). El roadmap se deja para desarrollo posterior.

Se conserva el autor de la actividad y se filtra por identificación actual de cliente. El directorio muestra cinco filas y despliega los contactos a demanda. Caja admite ventas rápidas totalmente pagadas sin correo y modifica fotos, orden y precios. Vendedores conserva sus tres permisos con interruptores. El perfil agrupa negocio, nombre, pantalla completa y solicitud de clave. SMTP y POS_PLATFORM_WEB_BASE son necesarios. El correo inicial sin verificar requiere la contraseña actual y consumo del enlace.

Pasaron 43 pruebas API y 7 web durante desarrollo. PostgreSQL temporal comprobó invitación consumida, expiración y consumo concurrente de clave con correo simulado. Pendientes verificación conjunta en demo y revisión humana. No se envió correo externo.

## 2026-12-15 · Vincula bodegas y traslada existencias entre negocios del mismo administrador

HU-02 · codex/traslados-bodega. Entrada y salida atómicas sin dinero entre productos de igual nombre y unidad. Se comprobó con PostgreSQL el rechazo de vínculos ausentes, sentido inverso, falta de stock y permisos, y reintento concurrente. Vínculo permanente en esta versión. Pendiente revisión humana.

## 2026-12-15 · Registra ventas a crédito, abonos, devoluciones y pérdidas sin duplicar stock

HU-04 y HU-05 · codex/devoluciones-caja. El crédito requiere cliente. Se conserva el comprobante desde la entrega, se liquida primero el saldo con la devolución y solo el excedente es reembolso. Vista neta para resumen y filtros. Agentes verificaron devolución, abono, cierre por pérdida, concurrencia e idempotencia con PostgreSQL. El acceso al listado de abonos se integra con la separación de Cartera en la siguiente entrega. Pendientes demo y revisión humana.

## 2026-12-16 · HU-02 a HU-05 · codex/cartera-proveedores

Se separan Proveedores, Cartera y Préstamos. La bodega conserva las ventas normales por decisión del usuario. El traslado sin cobro requiere vínculo unidireccional y autorización en ambos negocios.

El pedido de inventario pendiente reserva una referencia y no suma stock ni admite abonos. Un administrador puede cancelarlo con motivo o recibir todo o parte. Para una recepción parcial se calcula el costo proporcional con precisión de hasta doce decimales y se documenta el faltante. El movimiento se genera una sola vez. Al cancelar un saldo como pérdida se registra el motivo sin simular un pago. Los pedidos no recibidos nunca entran en compras. Se conservan las deudas anteriores sin inventar vínculos.

La venta a crédito usa un registro interno para descontar el stock y emitir el comprobante. Historial muestra la operación pendiente como préstamo y al cierre como venta. El resumen reconoce el total neto el día del cierre. Los abonos de clientes se registran en efectivo. La identificación del filtro corresponde a la ficha actual.

Verificación independiente con pos-revision a 1024 × 768 y 1366 × 820. Se comprobó el directorio desplegable, perfil, filtro por identificación, visibilidad de crédito, cobro rápido, acceso a devoluciones, aislamiento entre negocios y cierre de pedido de prueba sin recepción. Se redujo el margen vertical al detectar que el botón de cobro quedaba en el borde inferior. El navegador de pruebas bloqueó pantalla completa y permitió usar la vista compacta. Quedan prueba en tablet física, entrega real de correo con SMTP configurado y revisión humana en orden de dependencia.

Suite conjunta final en base temporal con 43 pruebas de API, 20 de integración PostgreSQL y 7 de web aprobadas. Compilación Docker y migración local en el puerto 3410 correctas.
