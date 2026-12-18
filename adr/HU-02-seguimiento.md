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

## 2026-11-27 · Persistencia inicial de compras

- Rol: desarrollo de API.
- Rama: `feat/hu-02-persistencia-compras`.
- Base del incremento: `10c3907` en el PR #10 de captura.
- Siguiente responsable: evaluación independiente.

La [migración 003](../apps/api/src/database/migrations/003-purchases.sql)
guarda cada compra con clave compuesta por negocio e identificador. Las
líneas conservan los snapshots como JSONB con cantidades y costos textuales.
El total, el abono y el saldo se guardan como valores numéricos exactos y el
repositorio los devuelve como texto. PostgreSQL rechaza actualizaciones,
eliminaciones y truncado de las compras registradas.

El [repositorio](../apps/api/src/modules/purchases/postgres-purchase-repository.ts)
recibe un pool o el cliente de una transacción administrada por el llamador.
Un identificador duplicado se rechaza aunque el cuerpo sea idéntico. La
clave de operación para reintentos y su política de idempotencia se integrarán
con la confirmación. Allí se deberá resolver el catálogo del negocio autorizado
y confirmar en una sola transacción los movimientos de inventario
correspondientes. Las correcciones se registrarán como operaciones
separadas. Siguen pendientes inventario, contabilización y HTTP.

Para aplicar la migración una vez desde `apps/api` en una base de desarrollo:

```sh
psql "${DATABASE_URL:?Configura la base de desarrollo}" -X -v ON_ERROR_STOP=1 --single-transaction -f src/database/migrations/003-purchases.sql
```

`bun run test` compiló y aprobó las 13 pruebas unitarias. La
[integración de compras](../apps/api/test/purchases-postgres.integration.cjs)
en PostgreSQL 19.0 comprobó lectura exacta, los tres estados de pago,
aislamiento por negocio, duplicados con cuerpos iguales o distintos,
rechazo de reescrituras y reversión de una compra dentro de una transacción.
`bun run test:postgres` pasó ambas integraciones, compras y catálogo, con
`POS_TEST_DATABASE_URL` apuntando a una base descartable.

Desarrollo aplicó AGENTS.md, flow.md y la skill de desarrollo. Se mantuvieron
las dependencias ya fijadas.

### Evaluación independiente de persistencia

El 2026-11-27, evaluación aplicó AGENTS.md, flow.md y la skill de revisión.
En una copia limpia de `54ef4ef`, la instalación congelada mantuvo
`bun.lock`, la compilación pasó y se aprobaron 13 pruebas unitarias y dos
integraciones con PostgreSQL 19.0 local. El clúster se detuvo al finalizar.

Se comprobó la recuperación exacta de compras y de sus importes, el
aislamiento por negocio, los conflictos de identificador, el rechazo de
actualización, borrado y truncado, y la reversión de una inserción mediante
rollback. La ficha de clientes y las compras usan el mismo comando
`test:postgres` y cada integración usa un esquema propio generado al iniciar.

El diff contra `10c3907` pasó `git diff --check` y sumó 300 líneas antes
de este registro. Se aprueba la persistencia inicial para revisión humana.
HU-02 sigue abierta para stock, correcciones y el resto de sus criterios.

## 2026-11-27 · Entradas de inventario y saldo por producto

- Rol: desarrollo de API.
- Rama: `feat/hu-02-movimientos-entrada-stock`.
- Alcance: entradas de inventario por compra y consulta de saldo por producto.
- Siguiente responsable: evaluación independiente.

Aplica la [migración 004](../apps/api/src/database/migrations/004-inventory-movements.sql)
después de las migraciones de catálogo y compras. El
[repositorio de inventario](../apps/api/src/modules/inventory/postgres-inventory-repository.ts)
guarda una compra y todas sus entradas en una sola transacción. Cada entrada
usa la cantidad en unidad base del snapshot persistido, conserva el negocio,
producto, fecha, operador, tipo y referencia a la compra y su línea, y se
protege contra cambios o eliminación. El factor y el peso real se consultan
en la línea de compra correspondiente.

Una clave de compra repetida se rechaza sin duplicar entradas. Las referencias
impiden contabilizar productos de otro negocio o una unidad distinta a la
del catálogo. Una vez existe historial, el cambio de unidad base del producto
requiere un procedimiento de migración que se definirá por separado.

La consulta suma cantidades exactas en PostgreSQL y las devuelve como texto.
Un producto conocido sin entradas tiene saldo cero. La compra y sus entradas
se revierten juntas si falla una línea. No se generan movimientos retroactivos
para compras creadas antes de la migración. Quedan pendientes la clave de
operación para reintentos, la exposición con sesiones, el tablero, salidas por
venta, devoluciones, correcciones, mermas y su impacto en costos.

Desarrollo aplicó AGENTS.md, flow.md y la skill de desarrollo. Se mantuvieron
las dependencias ya fijadas.

`bun install --frozen-lockfile` restauró las dependencias fijadas y
`bun run test` compiló y pasó las 21 pruebas unitarias. En un clúster
descartable de PostgreSQL 19.0, `bun run test:postgres` aprobó las cuatro
integraciones. La [prueba de inventario](../apps/api/test/inventory-postgres.integration.cjs)
verificó precisión, saldo cero, aislamiento, trazabilidad, reintentos
concurrentes y reversión ante una línea de otro negocio o unidad. El
clúster se apagó al terminar.

### Evaluación independiente de entradas y saldo

El 2026-11-27, evaluación aplicó AGENTS.md, flow.md y la skill de revisión.
Desde una copia limpia de `c6d5b8b`, la instalación congelada conservó
`bun.lock` y pasaron las 21 pruebas unitarias y las cuatro integraciones.
Se usó un clúster PostgreSQL 19.0 nuevo en el puerto local 55434 y se detuvo
al finalizar.

La prueba observó una sola compra y un solo conjunto de entradas ante dos
solicitudes concurrentes con el mismo identificador. Una línea inválida
revirtió la compra completa y conservó el saldo. Se verificaron el saldo
decimal exacto, el aislamiento por negocio y el historial con actor, fecha
y línea de origen. El incremento registra las entradas de compras nuevas.

El diff de implementación frente a `be66a89` pasó `git diff --check` y sumó
317 líneas. Evaluación aprueba el incremento y lo entrega a coordinación para
revisión humana. HU-02 sigue abierta para los criterios pendientes.

## 2026-12-09 · Revisión de la interfaz de compra

- Rol: revisión de la integración web.
- Rama: `codex/ajustes-operativos-pos`.
- Criterio: captura de cantidad, formato y costo de una compra pagada.
- Traspaso: coordinación para corregir y verificar en navegador.

La revisión leyó AGENTS.md, flow.md y la skill pos-revision. El diff muestra
Cantidad y Formato en una fila, creación de formatos en la segunda tarjeta,
acceso a existencias desde el título, validación requerida en español y
confirmación visible durante cuatro segundos. La verificación visual y el
registro en PostgreSQL corresponden al recorrido integrado de coordinación.

Una ejecución aislada con Bun comprobó que la primera versión del formateador
muestra `1000000` como `$ 1.000.000` y conserva `$ 1.000.000,50`.
También reprodujo que `1000000.50` se convierte en `$ 100.000.050` y que
`-100` se convierte en `$ 100`. Se remitió el hallazgo a coordinación para
corregir la normalización y repetir ambos casos.

Coordinación corrigió la conversión y aplicó el formato colombiano cuando el
campo pierde el foco. En el navegador con PostgreSQL descartable, el costo
`1000000.50` se mostró como `$ 1.000.000,50` y el formulario rechazó `-100`.
La compra de tres cajas de
2 kg mostró su confirmación durante cuatro segundos y dejó 6 kg en stock.
Una venta posterior de una caja por Bre-B dejó 4 kg. También se comprobó
el mensaje «Campo requerido» y el resaltado del campo en modo oscuro.

## 2026-12-10 · Entradas manuales propias del vendedor

Rama `codex/stock-vendedor-precio-negociado`. El vendedor registra entradas
manuales de productos existentes con formatos fijos y corrige solo las suyas.
La corrección registra un motivo y la diferencia, conserva el factor
original y bloquea un saldo negativo. El registro manual no crea una compra
ni un movimiento de caja. La migración 024 conserva las revisiones y suma
su efecto al saldo de inventario.

Desarrollo y revisión aplicaron AGENTS.md, flow.md y las skills del rol.
La integración verificó aislamiento por autor y negocio, correcciones sin
reescritura, reintentos y rechazo de un ajuste por debajo de cero después de
una venta. En navegador se agregaron 13 kg y se corrigió la entrada a 12 kg.
Sigue revisión humana.

## 2026-12-17 · HU-02 y HU-05 · Cancelación de compras

Rama codex/cancelar-compra sobre origin/main. Desarrollo, revisión y coordinación
leyeron AGENTS.md, flow.md y pos-desarrollo o pos-revision según su rol.
Se consultó pos-dependencias para verificar el entorno de prueba.

El administrador abre la compra desde Inventario, Historial o el detalle de
Cartera. Por acuerdo con el usuario, tanto la fecha de compra como el registro
deben ser de hoy en Bogotá. Se requiere motivo y, si hubo pago, confirmar
que se recuperó o nunca ocurrió. No se transfieren fondos. Se bloquean los
abonos posteriores, ajustes vinculados y existencias insuficientes.

La migración 042 conserva el original y registra una cancelación inmutable
con usuario, hora y motivo. Se revierte el stock y se cierra la deuda sin
crear abonos. La operación comparte bloqueos con abonos y movimientos de
producto. Se conserva la hora original de compra en Historial y se distingue
la cancelación en Cartera, según los hallazgos de la revisión independiente.

Pasaron 44 pruebas de API, 20 de web y 20 de integración con PostgreSQL
19.0 temporal, misma versión de compose.yaml, sin nuevas dependencias.
Se usaron los [binarios de EDB](https://www.enterprisedb.com/download-postgresql-binaries)
porque el kit local estaba incompleto. Se verificaron permisos, aislamiento,
reintentos simultáneos, saldos, fechas, stock y ajustes. Chrome con API
simulada a 1360 y 375 px comprobó el formulario, el bloqueo hasta confirmar
el pago y el resultado en Historial. No se cancelaron compras reales.
Sigue revisión humana y aplicación de la migración al desplegar.
