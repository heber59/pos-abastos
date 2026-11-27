# Arquitectura

El repositorio contiene la [base local de la API](apps/api/README.md). La
arquitectura general es una propuesta a partir de las
[historias de usuario](HU/README.md) y el [presupuesto de infraestructura](costos.md).
Las decisiones que se confirmen
o cambien se registran en [adr/](adr/README.md).

- **Frontend web con Next.js.** Pantallas operativas y administrativas, consumo
  de la API y persistencia local de las ventas pendientes de sincronización.
- **API con NestJS.** Reglas de negocio, autorización, validaciones e
  integraciones. Organizar por catálogo, inventario y compras, clientes, ventas
  y pagos, cartera, caja, auditoría y sincronización.
- **PostgreSQL.** Datos operativos confirmados, migraciones y transacciones. La
  confirmación de una venta registra de forma atómica la venta, el pago o saldo
  y los movimientos de inventario. Las correcciones conservan el historial.
- **Ventas sin conexión.** Con sesión iniciada y datos locales disponibles, el
  frontend conserva la venta pendiente y su identificador. Al reconectar, la API
  valida con datos vigentes, evita duplicados por identificador y devuelve el
  resultado. Los conflictos quedan visibles para revisión.
- **Infraestructura.** Docker figura en el presupuesto como opción de
  empaquetado. El uso de Redis y los detalles de despliegue quedan por definir
  según las necesidades de implementación.
- **Facturación electrónica.** Segunda entrega, sujeta a la aprobación del
  proveedor según HU-09.

Consultar la [estructura de carpetas](estructura-carpetas.md) para ubicar cada
parte antes de introducir código.
