# HU-02 · Registrar compras y gestionar inventario

## 2026-11-27 · Dominio de captura de compra

- Rol: desarrollo de API.
- Rama: `feat/hu-02-dominio-compras`.
- Alcance: primer criterio de [HU-02](../HU/README.md#hu-02--registrar-compras-y-gestionar-inventario).
- Siguiente responsable: evaluación independiente.

[La captura de compra](../apps/api/src/modules/purchases/purchase.ts) registra
una fecha de calendario y una o más líneas de productos. Usa los formatos
habilitados para compra del catálogo y conserva en cada línea la cantidad,
el formato y su factor o peso efectivo. El costo total de cada línea y el
monto pagado inicialmente se reciben como decimales no negativos. Se suman
los costos sin redondeo y se calcula el saldo. El importe pagado determina si
la compra quedó pagada, con un abono o como deuda. Cuando hay saldo se requiere
una fecha de vencimiento válida.

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. Se reutiliza la
aritmética exacta del catálogo y el ejecutor de pruebas existente.

En `apps/api`, `bun install --frozen-lockfile` restauró las dependencias ya
fijadas de catálogo y `bun run test` compiló y pasó 13 pruebas con Node.js
26.13.1. Las seis [pruebas de compras](../apps/api/test/purchases.test.cjs)
cubren formatos de compra, trazabilidad al editar, estados de pago, precisión
decimal y rechazo de entradas inconsistentes.

Quedan pendientes la persistencia, el tablero y las operaciones de stock,
las correcciones, los costos promedio, y la exposición HTTP. HU-05 cubre los
proveedores o acreedores y los pagos posteriores.
