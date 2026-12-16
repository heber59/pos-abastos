# HU-03, HU-04 y HU-05 · Operación desde tablet

## 2026-12-15 · codex/operacion-tablet sobre #91

Coordinación y desarrollo leyeron AGENTS.md, flow.md y pos-desarrollo. El equipo repartió Caja, perfil y [roadmap del operador](../HU/roadmap-operador.md). El roadmap se deja para desarrollo posterior.

Se conserva el autor de la actividad y se filtra por identificación actual de cliente. El directorio muestra cinco filas y despliega los contactos a demanda. Caja admite ventas rápidas totalmente pagadas sin correo y modifica fotos, orden y precios. Vendedores conserva sus tres permisos con interruptores. El perfil agrupa negocio, nombre, pantalla completa y solicitud de clave. SMTP y POS_PLATFORM_WEB_BASE son necesarios. El correo inicial sin verificar requiere la contraseña actual y consumo del enlace.

Pasaron 43 pruebas API y 7 web durante desarrollo. PostgreSQL temporal comprobó invitación consumida, expiración y consumo concurrente de clave con correo simulado. Pendientes verificación conjunta en demo y revisión humana. No se envió correo externo.

## 2026-12-15 · Vincula bodegas y traslada existencias entre negocios del mismo administrador

HU-02 · codex/traslados-bodega. Entrada y salida atómicas sin dinero entre productos de igual nombre y unidad. Se comprobó con PostgreSQL el rechazo de vínculos ausentes, sentido inverso, falta de stock y permisos, y reintento concurrente. Vínculo permanente en esta versión. Pendiente revisión humana.

## 2026-12-15 · Registra ventas a crédito, abonos, devoluciones y pérdidas sin duplicar stock

HU-04 y HU-05 · codex/devoluciones-caja. El crédito requiere cliente. Se conserva el comprobante desde la entrega, se liquida primero el saldo con la devolución y solo el excedente es reembolso. Vista neta para resumen y filtros. Agentes verificaron devolución, abono, cierre por pérdida, concurrencia e idempotencia con PostgreSQL. El acceso al listado de abonos se integra con la separación de Cartera en la siguiente entrega. Pendientes demo y revisión humana.
