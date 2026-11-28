# Alcance operativo para el primer negocio

El primer negocio debe poder comprar productos por peso, consultar
existencias, registrar clientes y ventas, recibir pagos y llevar los saldos
pendientes de compras y ventas. También necesita registrar mermas y consultar
un tablero basado en esas operaciones. El alcance guía la implementación por
incrementos del [backlog](README.md). La decisión se registra en el
[ADR 0012](../adr/0012-alcance-primer-cliente.md).

## Orden y criterios de verificación

1. **Catálogo y primera entrada** · HU-01, HU-02, HU-03 y HU-07. El
   administrador configura un producto que se compra y se vende por peso,
   registra una compra y consulta el saldo en kg. Por ejemplo, al registrar
   una compra de 10 kg, la existencia aumenta en 10 kg y el historial
   identifica la entrada y su compra de origen. La compra conserva fecha
   y hora, cantidades, costos y estado de pago. Este recorrido requiere
   catálogo, permisos de administrador y persistencia de compra e inventario.
2. **Cliente, venta y cobro** · HU-03, HU-04 y HU-07. El vendedor crea o
   encuentra la ficha de un cliente y vende, por ejemplo, 2,5 kg de los
   10 kg disponibles. Una confirmación exitosa deja 7,5 kg y enlaza el
   movimiento con la venta, su fecha y hora y el cobro. Reintentar la
   misma operación conserva una sola venta, un solo registro de sus pagos
   y una sola salida de stock. Se verifican los medios previstos para este
   negocio (efectivo, Nequi, transferencia bancaria y Bre-B) con los nombres
   y destinos acordados. Para transferencias, comprobar que se puede
   capturar o adjuntar una foto como soporte manual y consultar a qué pago
   corresponde. El flujo usa la persistencia, stock y catálogo del punto
   anterior, más la ficha del cliente y la configuración de pagos de HU-03.
3. **Crédito y abonos** · HU-05 y HU-06, sobre compras y ventas confirmadas.
   Una compra a crédito deja una cuenta por pagar y una venta a crédito deja
   una cuenta por cobrar. Cada saldo tiene un vencimiento y una contraparte.
   Comprobar un abono parcial y un pago del resto en ambos casos. El saldo
   disminuye por el importe registrado, conserva trazabilidad de los pagos y
   llega a cero sin crear otra compra, venta o salida de inventario.
4. **Mermas configurables** · HU-02 y HU-07, sobre saldo existente. El
   administrador configura un motivo de merma con nombre y alias, luego
   registra una cantidad usando ese motivo. Comprobar la reducción del
   saldo y que el historial permite identificar la cantidad, producto,
   fecha, actor y motivo de la operación. La semántica del alias se acuerda
   antes de consolidar la configuración.
5. **Tablero** · HU-06 con datos de compras, ventas, pagos, crédito e
   inventario. Generar operaciones ficticias en al menos dos fechas,
   consultar un período y conciliar los indicadores acordados con las
   operaciones de ese período. Un abono reduce cartera y el cobro se
   refleja en caja sin volver a contabilizar la venta como ingreso
   del período. Validar acciones y consultas según rol.

El entorno de revisión usa datos ficticios, incluidas las fotos de
prueba. El registro de pagos y soportes es manual. Las integraciones
bancarias quedan fuera de este recorte.

## Punto de partida

| Trabajo | Estado en la planificación |
| --- | --- |
| [PR #21](https://github.com/heber59/pos-abastos/pull/21) | Integrado. Registra las entradas de compra y calcula existencias por producto. |
| [PR #22](https://github.com/heber59/pos-abastos/pull/22) | Integrado. Persiste la configuración de medios y destinos de pago por negocio. |
| [PR #23](https://github.com/heber59/pos-abastos/pull/23) | En revisión. Guía de arranque y exclusión de artefactos locales. |
| [PR #24](https://github.com/heber59/pos-abastos/pull/24) | En revisión. Persistencia de marca y tema del negocio. |

Se reutiliza la base existente. La evaluación de repositorios, dominio o
demo aporta evidencia parcial. Cada recorrido operativo requiere probar la
interfaz, la API, la persistencia y los permisos que le correspondan.

## Decisiones por confirmar

| Decisión | Caso que depende de ella |
| --- | --- |
| Quién da de alta al primer administrador, cómo entra el personal y cómo se recupera o revoca acceso | Acceso operativo al negocio y verificación de roles. |
| Si la cédula es única por negocio y cómo resolver coincidencias existentes | Registro y búsqueda de clientes antes de asociarlos a ventas. |
| Qué precisión, incremento mínimo y criterio de redondeo requiere el peso expresado en kg | Captura, validación y presentación de cantidades en compra, venta y merma. |
| Nombres y destinos exactos de los medios, cuándo se exige foto y quién puede consultarla, cuánto tiempo se conserva | Configuración de caja, captura y consulta del soporte. |
| Si fecha y hora corresponden al momento efectivo de la compra o venta, al momento de registro o a ambos, y qué zona horaria usa el negocio | Marcas de tiempo, consultas e indicadores por período. |
| Si el alias de una merma es obligatorio, puede repetirse o sirve para búsqueda/selección | Configuración y uso de motivos. |
| Qué indicadores aparecen primero, cómo se calculan y con qué período inicial | Validación de los totales del tablero. |

Desarrollo puede avanzar con las partes verificables de cada recorrido
mientras se acuerdan las decisiones que afectan la operación. El resto
de HU-01 a HU-07 y los alcances de venta sin conexión (HU-08) y facturación
electrónica (HU-09) conservan su lugar en el [backlog](README.md).
