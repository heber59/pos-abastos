# 0036. Auditoría de confirmaciones de compras y ventas

Las confirmaciones operativas agregan al historial del negocio el actor, la hora UTC que genera PostgreSQL, el tipo de recurso, el identificador interno y el resultado `confirmed`. El panel del operador muestra estos datos con el filtro por negocio y la paginación existentes.

El evento se registra en la misma transacción que el documento y el movimiento de inventario. Un fallo revierte las tres operaciones. La repetición de una venta ya confirmada reutiliza el resultado previo. Una compra duplicada conserva su respuesta de conflicto. Un índice único por negocio, tipo y referencia protege el historial de duplicados.

La migración conserva los eventos de acceso históricos. Las confirmaciones anteriores, los intentos rechazados, los importes y los datos del cliente no se agregan al historial de esta entrega.
