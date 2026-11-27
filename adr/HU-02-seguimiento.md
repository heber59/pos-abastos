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

## 2026-11-27 · Evaluación independiente de captura

Con las reglas de AGENTS.md, flow.md y la skill de revisión, evaluación
repitió el recorrido desde una copia limpia de `48304df`. La instalación
congelada conservó el hash de `bun.lock` y `bun run test` compiló y pasó
las 13 pruebas, incluidas las siete de catálogo.

Se comprobaron fechas, formatos habilitados para compra, peso efectivo,
instantáneas históricas, total y saldo exactos, pago completo, abono, deuda
y vencimiento. El diff contra `1b6ce02` pasó `git diff --check` y sumó
370 líneas antes de agregar esta evidencia. La captura de dominio queda
aprobada para revisión humana. Coordinación recibe la entrega y HU-02
sigue abierta para los criterios restantes.

## 2026-11-27 · Seguimiento y traspaso de HU-02

- Rol: responsable de HU.
- Evidencia: evaluación independiente registrada en `ff07649`.
- Estado: [en desarrollo](../HU/README.md#hu-02--registrar-compras-y-gestionar-inventario).

Tras revisar AGENTS.md y flow.md, se registra la aprobación técnica de la
captura de compras dentro del alcance del dominio. Coordinación presenta ese
incremento al usuario para revisión. Desarrollo recibe el traspaso para
persistencia y conexión de las compras con los movimientos de inventario.
Quedan pendientes el tablero de existencias y sus filtros, las correcciones
con trazabilidad, las mermas y demás ajustes autorizados, la integración de
ventas y devoluciones en el saldo, y la exposición HTTP. La evaluación de
estos criterios y su integración quedan abiertas.
