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

## 2026-11-28 · Confirmación interna y descuento de stock

- Rol: desarrollo de API.
- Rama: `feat/primer-cliente-confirma-venta`.
- Siguiente responsable: evaluación independiente.

La [confirmación](../apps/api/src/modules/sales/postgres-sale-confirmation.ts)
recibe una venta validada y toma el negocio y el operador de su llamador
interno. PostgreSQL guarda la venta, los cobros o saldo y las salidas en
una transacción. Bloquea las filas del catálogo por identificador antes
de contabilizar. Comprueba la cantidad total por producto con los
movimientos de la transacción. Si algún saldo quedaría negativo, revierte
la venta completa.

El reintento de una venta confirmada devuelve el registro original cuando
coinciden la clave dentro del negocio, los datos de dominio y el operador.
Si cambian esos datos o la venta previa carece de salidas, informa conflicto.

La [migración 010](../apps/api/src/database/migrations/010-sale-inventory-movements.sql)
se aplica después de las migraciones 001, 002, 003, 004 y 009. Las salidas
son inmutables y enlazan venta, línea, producto, unidad y actor. La vista
de cantidades descuenta las salidas de las entradas. La consulta de
historial de entradas conserva su alcance. La unión para auditoría y la
exposición autorizada, reversiones, cobros posteriores y fecha efectiva
siguen pendientes. Las futuras operaciones que descuenten stock deben
usar el mismo orden de bloqueo por negocio y producto.

Tras aplicar AGENTS.md, flow.md y la skill de desarrollo, pasaron la
compilación, 27 pruebas unitarias y siete integraciones PostgreSQL 19.0.
La [prueba](../apps/api/test/sale-confirmation-postgres.integration.cjs)
cubre 10 kg comprados menos 2,5 kg vendidos, saldo de 7,5 kg, dos cobros,
reintentos iguales y divergentes, aislamiento, reversión y concurrencia.
El clúster temporal se apagó al terminar.

### Evaluación independiente de confirmación

El 2026-11-28, la revisión confirmó que 10 kg de entrada menos 2,5 kg de
venta dejan 7,5 kg, que el reintento idéntico conserva el registro sin
duplicar cobros ni salidas y que el reintento divergente falla. Se
comprobaron el ámbito por negocio y la reversión de la operación cuando
falla una salida o una venta concurrente dejaría saldo negativo.

La primera prueba de combinación con la hora de compra detectó que la
preparación de ventas omitía la migración 008. Tras la corrección en
`124ee75`, la prueba aplica las migraciones disponibles en orden. La
rama aislada pasó 27 pruebas unitarias y siete integraciones. El árbol
simulado `e64605c`, que combina la rama con `f86e2fd`, pasó 30 unitarias
y nueve integraciones. Ambas copias se instalaron con el archivo de
bloqueo congelado y usaron clústeres separados de PostgreSQL 19.0 que se
detuvieron al terminar. Se aprueba el incremento para revisión humana.

## Circuito web de venta en efectivo

Preparación administrativa, selección de producto y cliente, confirmación y
recibo persistido en el [ADR 0024](0024-circuito-web-caja.md).

## 2026-12-09 · Captura de Caja y medios de pago

- Rol de desarrollo en `codex/ajustes-operativos-pos`. Siguiente responsable de evaluación y UX/UI.

Caja conserva la cédula buscada y usa ese valor para registrar al cliente si
no lo encuentra. El formulario pide nombre, correo y contacto. Los dos
controles de precio muestran el monto y el formato de venta seleccionado.
La cantidad de formatos se declara por separado.

Medios de pago permite habilitar efectivo, Bre-B o Nequi por negocio. Caja
registra un medio y destino activos por venta. El reintento compara el destino
y conserva el recibo y la salida originales. Las solicitudes previas que
omiten el destino siguen usando efectivo.

Se aplicaron AGENTS.md, flow.md y pos-desarrollo. Pasaron 41 pruebas unitarias
y la [integración HTTP con PostgreSQL](../apps/api/test/catalog-http-postgres.integration.cjs).
La integración verifica permisos, aislamiento, activación de ambos destinos,
confirmación por Bre-B y rechazo del reintento con un destino distinto.
Queda pendiente la evaluación independiente y de UX/UI.
## 2026-12-09 · Recibo por correo e historial de ventas

- Rol: desarrollo y verificación integrada. Rama `codex/historial-ventas-recibo-correo`.
- Criterios: comprobante de venta de HU-04 y consulta de ventas de HU-07.
- Traspaso: revisión humana de la entrega.

El administrador abre el historial en una pestaña nueva desde Mi negocio.
El historial muestra las ventas del negocio de más recientes a más antiguas,
en páginas de 50. El recibo muestra cliente, productos, formato, cantidad,
precio, importe y pagos registrados. Las ventas nuevas conservan también el
nombre del producto. Para ventas antiguas se usa el nombre del catálogo si
sigue disponible. La migración 021 agrega el índice del historial.

El botón envía el comprobante al correo válido de la ficha vinculada con la
venta. La API resuelve el destinatario dentro del negocio de la sesión y
reutiliza SMTP con la configuración `POS_SMTP_*`. El envío requiere una
acción explícita y la pantalla informa si falta destinatario o SMTP.

Pasaron la compilación web, 41 pruebas unitarias y 17 integraciones PostgreSQL.
La integración verificó orden, cursor, permisos y aislamiento del historial,
así como destinatario, contenido del comprobante y rechazo de destinatarios
externos al contrato mediante un transporte simulado. En navegador, una
venta ficticia de dos cajas por 9.000 COP se abrió en otra pestaña, mostró
sus productos y pago, y dejó el botón deshabilitado sin SMTP. Queda pendiente
verificar la entrega con el proveedor SMTP del despliegue.

## 2026-12-09 · Selección automática y foto temporal de transferencias

Rama `codex/gestion-clientes-y-cobros`. El evaluador aplicó AGENTS.md, flow.md
y pos-revision. Caja selecciona automáticamente una coincidencia única.
Con cédulas históricas duplicadas mantiene la elección entre las fichas.
El precio interpreta el punto como separador de miles y la coma como
separador decimal, y se formatea al salir del campo.

La foto JPEG, PNG o WebP se prepara hasta 64 KiB y se guarda en la misma
transacción que la venta. El recibo la enlaza durante 24 horas. La consulta
impide leerla al vencer y el proceso de depuración borra las vencidas al
iniciar y cada minuto. Los respaldos lógicos documentados excluyen sus datos.

Pasaron 41 pruebas unitarias, 17 integraciones PostgreSQL y la compilación
web. El navegador confirmó la selección automática, el importe
`$ 1.000,50` y el bloqueo de la transferencia sin foto. El selector de
archivos del navegador se interrumpió. La venta con foto se comprobó por
HTTP y la ruta web devolvió exactamente los mismos bytes. La integración
verificó aislamiento, vencimiento, eliminación y reintento sin duplicar la
venta. Sigue revisión humana del PR.

## 2026-12-10 · Precio total negociado en Caja

Rama `codex/stock-vendedor-precio-negociado`. Caja admite precio por formato
o total negociado. La venta y el recibo registran el total pactado con
precisión decimal. La cantidad y el formato siguen determinando la salida
de inventario. La integración confirmó el cobro exacto y el rechazo de un
reintento con precio diferente. En navegador se vendieron 12 kg por
200.000 COP, quedaron 0 kg y el vendedor pudo cerrar sesión.

La entrega se basa en el PR #79 para incorporar el botón de cierre de
sesión. Pasaron la compilación web, 42 pruebas unitarias y 17 integraciones
PostgreSQL. Sigue revisión humana.

## 2026-12-10 · Foto de transferencia con cámara

Caja ofrece activar la cámara al seleccionar transferencia, capturar la
foto y revisar la captura antes de confirmar. Se conserva el archivo como
alternativa y se emplea la retención de 24 horas vigente. Se verificaron en
navegador los controles de cámara y archivo en el Compose aislado. Quedó
pendiente la captura con cámara física.

## 2026-12-15 · HU-04 · Recibo térmico y correo

Rama codex/recibo-termico sobre codex/actividad-negocio (#89). Se leyeron AGENTS.md, flow.md y pos-desarrollo. QA independiente con pos-revision.

La venta confirmada proporciona las mismas líneas de recibo para pantalla, correo e impresión. Permite reimpresión sin repetir el cobro. Es un comprobante operativo. La factura electrónica sigue fuera de este cambio.

Para Android y la PT-210 se eligió RawBT como puente Bluetooth externo. El usuario entrega el contenido del recibo a esa aplicación al imprimir. Se rasteriza a 384 puntos para conservar acentos y evitar interpretar texto como comandos. La impresión del sistema cubre escritorio y recibos que exceden el límite del puente. Configuración en [README web](../apps/web/README.md).

Pasaron 42 pruebas API, 19 de integración PostgreSQL con correo simulado y 7 web. Compilación y demo local en 3410. QA abrió una venta desde Logs en Chrome a 1280 px y Android simulado a 360 px, sin desbordes. La vista de impresión aisló el recibo. SMTP deshabilitado en la demo.

Sigue revisión humana tras #89 y prueba física en Android con RawBT y PT-210. Validar tildes, totales y avance de papel antes de desplegar. No se envió correo real.

## 2026-12-17 · HU-04 · Producto y existencias en una línea

Desarrollo y comprobación visual en `codex/ventas-producto-disponible` desde
`origin/main`. Leídos AGENTS.md, flow.md y pos-desarrollo.

Ventas alinea el nombre y la cantidad en la misma fila. El nombre parte
de 18 px y la cantidad de 17 px con la fuente predeterminada. Se abrevia
«unidades» en las tarjetas. Se mantienen los gramos convertidos a kg y
la precisión original. Los nombres largos admiten elipsis y se muestran
completos al seleccionar. En contenedores menores de 640 px se usan dos
columnas y por debajo de 460 px una lista con miniatura lateral.

Pasaron las 18 pruebas web y la compilación de Next. En Chrome con API
simulada se midieron catálogos de cinco y nueve productos a 375, 560,
768, 1280 y 1600 px. Nombre y cantidad quedaron alineados sin solaparse
en los diez casos. A 560 y 768 px se abrevia «Semillas de ahuyama».
Pendiente revisión independiente de UX e integración humana.

## 2026-12-17 · HU-04 · Logo del recibo y contraste del portal

Rama `codex/recibo-logo-temas` desde origin/main. Desarrollo y revisión
independiente leyeron AGENTS.md, flow.md y las guías pos-desarrollo y
pos-revision según su rol. Se actualiza el acuerdo visual del ADR 0003
por solicitud del usuario. Cielo gana contraste, Mercado usa un fondo
verde más intenso y Startup usa acciones rosa y fondo degradado.
Las cuatro paletas comparten sombras y bordes suaves en tarjetas.

Se reutiliza la marca del negocio de la sesión durante la petición.
Al reimprimir se usa el logo vigente, como ocurre con el nombre.
El logo se muestra en pantalla, impresión del sistema, PDF y RawBT.
El correo sigue siendo texto plano. No se modifica la venta registrada.

Compilación Next y 20 pruebas web aprobadas. La revisión independiente
repitió las siete pruebas de PDF y térmica. Se agregó fondo blanco para
logos transparentes. Chrome con datos simulados a 1360 px, logo AlPos
y seis productos verificó las cuatro paletas en claro y oscuro. El
contraste mínimo del texto de la opción activa fue 6,58 a 1. Se comprobó
la cabecera con logo en el JPEG del PDF y en impresión simulada con
papel blanco y texto negro. A 375 px se comprobó Startup oscuro sin
desbordamiento horizontal. Pendiente revisión humana e impresión física
en PT-210, especialmente de logotipos con colores claros.

## 2026-12-17 · HU-04 · Desplazamiento de la tarjeta de cobro

Rama codex/ventas-scroll-cliente sobre origin/main. Desarrollo leyó AGENTS.md,
flow.md y pos-desarrollo. En la vista conjunta con al menos 720 px de ancho
disponible, la tarjeta de cliente y cobro permite desplazamiento vertical
interno. Sus campos mantienen el tamaño y las dos filas de productos se
reparten la altura disponible. En móvil el formulario permanece debajo
de los productos. La vista de venta en dos pasos conserva su distribución.

Compilación Next y 20 pruebas web correctas. Chrome con cinco productos
y búsqueda sin coincidencias contra API simulada. Antes y después de abrir
el registro, cada producto midió 405 px a 1920 × 960, 375 px a 1360 × 900,
309 px a 1024 × 768 y 80 px a 375 × 820. El panel llega hasta Confirmar
cobro y vuelve al inicio al elegir otro producto. No se enviaron ventas.
Pendiente revisión humana del PR, independiente de la cancelación de compras.
Revisión independiente con pos-revision aprobada. Se repitió la prueba con unidades coherentes en los datos simulados.
