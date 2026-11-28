# HU-04 · Vender, cobrar y descontar stock

## 2026-11-28 · Captura interna de venta

- Rol: desarrollo de API.
- Rama: `feat/primer-cliente-captura-venta`.
- Historias relacionadas: HU-04 y el crédito de venta de HU-05.
- Siguiente responsable: evaluación independiente.

El [dominio de venta](../apps/api/src/modules/sales/sale.ts) requiere un
identificador de cliente y una o más líneas. Aplica el formato habilitado
para venta, conserva su snapshot y calcula cada importe como cantidad
declarada por precio unitario del formato. El precio y la cantidad son
entradas decimales de este contrato. La base normalizada y el peso efectivo
se conservan para movimientos de stock, separados del cálculo del precio.

Los cobros se pueden dividir entre varios medios y destinos activos.
Cada cobro recoge los identificadores y nombres de medio y destino para
su referencia histórica. La configuración determina si requiere referencia
textual o soporte. El soporte se representa por un identificador opaco,
independiente del comprobante de venta. La carga de archivos y los datos
de cuenta quedan fuera del contrato.

El monto pagado y el saldo se derivan del total exacto. Los cobros que
superan el total son inválidos. Si queda saldo se exige una fecha válida
de vencimiento y el saldo se asocia al cliente de la venta.

Quedan pendientes confirmar redondeo y fecha efectiva, resolver cliente,
catálogo y configuración del negocio en la operación, validar stock,
persistir venta, cobros y salidas en una transacción y controlar los
reintentos. También quedan pendientes la autorización, las rutas, el
comprobante y las reversiones.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo.
`bun install --frozen-lockfile` y `bun run test` conservaron las dependencias
y compilaron. Pasaron 27 pruebas unitarias. Las
[seis de ventas](../apps/api/test/sales.test.cjs) cubren cliente, formatos,
peso efectivo, cobros combinados, reglas de soporte, destino activo,
vencimiento, saldo y precisión.

### Evaluación independiente

El 2026-11-28 se revisó `5fd1a71`. Desde una copia limpia, la instalación
congelada conservó `bun.lock`, la compilación terminó correctamente y
pasaron las 27 pruebas unitarias.

Se verificaron el identificador de cliente, las instantáneas y el precio
por formato, los cobros divididos y el saldo exacto a crédito. Se aplican
los requisitos de referencia y soporte por medio, y el soporte se conserva
como identificador opaco. El dominio deja pendientes la autorización,
la resolución de entidades del negocio y el descuento de stock. La
simulación de integración con la rama de historial HU-07 resolvió el
cambio compartido de calendario sin conflictos. Se aprueba el incremento
de dominio para revisión humana.

## 2026-11-28 · Seguimiento y traspaso de HU-04

- Rol: responsable de HU.
- Evidencia: evaluación independiente en `f33c70d`.
- Estado: [en desarrollo](../HU/README.md#hu-04--vender-cobrar-y-descontar-stock).

Coordinación recibe para revisión humana el dominio de captura de venta.
Se aprobaron el requisito de cliente, los formatos de venta, los cobros
divididos, el saldo a crédito y la representación de referencias y soportes.
El siguiente incremento debe resolver las entidades desde una sesión con
permisos, comprobar existencias y confirmar la venta, sus cobros o saldo y
la salida de stock en una operación que tolere reintentos.

Quedan pendientes la captura y consulta de la foto de soporte, la decisión
sobre fecha y hora de la operación, el comprobante y las reversiones. El
registro posterior de abonos corresponde a HU-05. HU-04 sigue en desarrollo
hasta verificar e integrar sus criterios completos.

## 2026-11-28 · Persistencia de ventas

- Rol: desarrollo de API.
- Rama: `feat/primer-cliente-persiste-venta`.
- Siguiente responsable: evaluación independiente.

La [migración 009](../apps/api/src/database/migrations/009-sales.sql) registra
ventas de solo inserción, con un identificador por negocio y una clave
foránea al cliente del mismo negocio. Conserva los datos históricos de las
líneas y los cobros. Los importes se almacenan como decimales exactos y el
instante de registro lo asigna PostgreSQL. La fecha efectiva sigue pendiente.

El [repositorio](../apps/api/src/modules/sales/postgres-sale-repository.ts)
devuelve el instante en UTC y admite un cliente de transacción. Insertar el
mismo identificador en el mismo negocio devuelve un conflicto de clave y
preserva la venta existente. La operación futura de confirmación debe
resolver los reintentos sin duplicar efectos, comprobar existencias y guardar
venta, cobros o saldo y salidas en una sola transacción. Las reversiones
deben conservar el registro original.

Pasaron la instalación congelada, la compilación, 27 pruebas unitarias y
6 integraciones con PostgreSQL 19.0 local. La prueba nueva verifica cliente
del mismo negocio, aislamiento, decimales y datos históricos exactos, hora
del servidor, rechazo de reescrituras y reversión de una transacción externa.
Se usaron datos ficticios y el clúster temporal se detuvo.

### Evaluación independiente de persistencia

El 2026-11-28 se evaluó `f50ad4d`. En una copia limpia, la instalación
congelada conservó `bun.lock`. Pasaron la compilación, 27 pruebas unitarias
y seis integraciones con PostgreSQL 19.0 local aislado. El clúster se
detuvo al finalizar.

Se verificaron el vínculo a un cliente del mismo negocio, los importes
exactos y las instantáneas, la hora UTC de registro y la reversión de una
transacción externa. El duplicado conserva la venta previa y PostgreSQL
rechaza las reescrituras. Se aprueba el incremento de persistencia para
revisión humana. La confirmación con descuento de stock sigue pendiente.
