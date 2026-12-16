# Historias de usuario del POS Abastos

El responsable de HU registra el estado y el enlace a la bitácora debajo del
título de cada historia cuando inicia su seguimiento. Las historias sin estado
registrado se consideran pendientes. Consultar el [flujo de trabajo](../flow.md).

## Alcance y orden de trabajo

La prioridad inmediata es el [alcance operativo para el primer negocio](primer-cliente.md).
Esta entrega toma criterios de las historias siguientes. El backlog conserva
los criterios completos y las entregas posteriores.

- **Primera entrega:** catálogo, inventario y compras, clientes, ventas y pagos, cierre de caja, cartera, auditoría y tablero financiero. El uso habitual es desde los equipos del negocio con internet. La continuidad sin conexión se limita al registro de ventas.
- **Segunda entrega:** evaluación e integración de facturación electrónica, con aprobación humana previa a la elección del proveedor.
- **Dependencias sugeridas:** implementar primero HU-01, HU-02 y HU-03. HU-04 consume las tres. HU-05 y HU-06 consumen compras, ventas y pagos. Aplicar HU-07 desde el primer movimiento. Implementar HU-08 sobre el flujo de venta en línea y evaluar HU-09 por separado.

## HU-01 · Configurar productos y unidades

**Estado:** En desarrollo. [Bitácora de HU-01](../adr/HU-01-seguimiento.md).

Como administrador, quiero definir cómo entra y se vende cada producto para controlar su stock en la unidad que corresponde.

- Puedo crear y editar el nombre del producto, su unidad base (peso o unidades) y sus presentaciones de venta.
- Puedo definir cajas, lonas o costales con peso o cantidad por empaque. Por ejemplo, puedo recibir 20 kg de naranja y vender por costal o por peso.
- Una venta de un costal de 20 kg descuenta 20 kg. Si se habilita una presentación de peso variable, registro el peso efectivo para ese movimiento.
- El sistema convierte cada cantidad a la misma unidad base, valida cantidades positivas y conserva en los movimientos históricos la presentación y el factor usados. Editar la configuración aplica a futuros movimientos.

## HU-02 · Registrar compras y gestionar inventario

**Estado:** En desarrollo. [Bitácora de HU-02](../adr/HU-02-seguimiento.md).

Como administrador, quiero registrar entradas y su costo real para saber cuánto compré, cuánto me costó y cuánto queda disponible.

- Una compra registra fecha, producto, cantidad en kilogramos o unidades, costo por línea y total. Permite indicar si quedó pagada, si hubo un abono o si quedó una deuda con fecha de vencimiento.
- El tablero de stock muestra existencias por producto en su unidad base y permite filtrar por producto. El saldo se actualiza con entradas, ventas confirmadas, devoluciones y ajustes autorizados.
- El vendedor puede agregar stock en kilogramos o unidades y corregir solo sus propias entradas manuales. La corrección registra un motivo y el delta, conserva el factor capturado e impide dejar existencias negativas.
- Una entrada puede corregirse cuando se registró mal. Si ya está confirmada, la corrección conserva el registro original, el motivo y el efecto en inventario y, cuando corresponda, en costos y saldos.
- La salida comercial nace de la venta. El administrador puede registrar movimientos separados por merma, pérdida, devolución o diferencia de conteo con motivo y cantidad. Una devolución de venta repone solo la mercancía efectivamente recibida y apta para volver a stock.

## HU-03 · Registrar clientes y configurar el negocio

**Estado:** En desarrollo. [Bitácora de HU-03](../adr/HU-03-seguimiento.md).

Como administrador, quiero configurar los datos que usa mi negocio para que cada vendedor pueda operar desde su equipo.

- Las fichas nuevas y las ediciones requieren nombre, identificación formada por letras, números o ambos y correo válido. El contacto es opcional. El administrador puede editar o retirar una ficha del directorio sin borrar el historial de ventas.
- El negocio puede configurar medios de pago y cuentas de destino. Por ejemplo, efectivo en caja o transferencia a una cuenta Bancolombia o Nequi. Las cuentas pueden inactivarse conservando los pagos históricos.
- El administrador configura si se ofrece comprobante de venta y si se solicita referencia o soporte para los medios que lo requieran.
- Hay dos roles. El vendedor registra ventas, crea y busca clientes para asociarlos, consulta stock y cierra su caja. El administrador también configura el negocio y los accesos, gestiona compras e inventario, autoriza ajustes y anulaciones y consulta costos y finanzas.
- El personal y el operador usan el mismo formulario. El operador puede crear otro negocio para un administrador activo desde el detalle de su negocio y ver el número de vendedores activos. El administrador cambia de negocio desde la cabecera y conserva los permisos propios de cada uno.

## HU-04 · Vender, cobrar y descontar stock

**Estado:** En desarrollo. [Bitácora de HU-04](../adr/HU-04-seguimiento.md).

Como vendedor, quiero registrar lo vendido y cómo se pagó para entregar un comprobante cuando se solicite y mantener actualizado el inventario.

- La venta rápida sin cliente exige pago completo y permite imprimir sin ofrecer envío por correo. Las ventas a crédito requieren cliente. Si la búsqueda por identificación encuentra una sola ficha, Caja la selecciona. Si no existe, puedo continuar sin cliente o crearla con nombre y correo, reutilizando la identificación buscada. El contacto es opcional.
- Cada línea identifica producto, presentación, cantidad y precio total de venta. El sistema calcula el total y valida stock antes de confirmar. Al confirmar registra venta, pagos o saldo pendiente y salidas de inventario como una sola operación.
- Caja solicita un solo precio de venta para toda la cantidad de la línea. La cantidad y la presentación determinan el descuento de inventario.
- Puedo dividir el cobro entre varios medios y cuentas. Por ejemplo, parte en efectivo y parte por transferencia a Nequi. Registro referencia o soporte según la configuración. La suma de pagos más el saldo pendiente debe coincidir con el total.
- Puedo generar un comprobante de venta según la configuración y registrar por separado el soporte del pago. Un reembolso o anulación autorizada conserva la venta original, registra su motivo y revierte los efectos que correspondan en stock, pagos y cartera.
- En Caja, los cobros por transferencia requieren una foto del comprobante. La foto queda disponible durante 24 horas para el negocio y después se elimina del almacenamiento operativo.
- Si confirmo dos veces la misma operación, el sistema registra una sola venta, un solo conjunto de pagos y un solo descuento de stock.

## HU-05 · Manejar compras y ventas con pago pendiente

**Estado:** En desarrollo. [Bitácora de HU-05](../adr/HU-05-seguimiento.md).

Como administrador, quiero consultar y saldar las deudas que quedan al comprar o vender para saber cuánto debemos y cuánto nos deben.

- En compras a plazo registro el proveedor o acreedor, el saldo y la fecha de pago acordada. En ventas a plazo, la deuda queda asociada al cliente y tiene fecha de pago acordada. Se pueden usar plazos de 15 o 30 días o una fecha específica.
- Puedo registrar abonos y pagos totales con fecha, medio y cuenta. El saldo disminuye por el abono y conserva el historial de pagos. Los saldos se pueden consultar como pendientes, vencidos o pagados.
- Las compras pendientes se muestran como cuentas por pagar y las ventas pendientes como cuentas por cobrar. El efectivo y las transferencias reflejan los pagos efectivamente registrados, incluso si ocurren en un día distinto al de la compra o venta.
- Una venta a plazo descuenta stock al confirmarse. Cobrarla después actualiza la cartera y la cuenta de pago sin generar otra venta ni otro descuento de stock.

## HU-06 · Cerrar caja y consultar el tablero financiero

Como vendedor, quiero cerrar caja al terminar el día. Como administrador, quiero revisar ingresos, egresos y utilidad para entender el resultado del negocio.

- El botón **Cerrar caja** muestra saldo inicial registrado, entradas y salidas de efectivo, efectivo esperado y totales por transferencia y cuenta. El vendedor digita el efectivo contado y el cierre guarda cualquier diferencia, el usuario y la fecha.
- El tablero permite filtrar por fechas y muestra efectivo en caja, transferencias por cuenta, total disponible, ingresos, egresos, compras, gastos, costo de lo vendido, utilidad y saldos por pagar y por cobrar. El administrador puede registrar gastos operativos con fecha, concepto, valor y medio de pago.
- La utilidad del período se calcula como ventas netas menos costo de lo vendido y gastos operativos registrados. Inventario adquirido y cobros de cartera aparecen en sus respectivos movimientos sin duplicar el costo ni el ingreso al calcular la utilidad.
- **Criterio inicial de costo:** usar promedio ponderado por cantidad disponible. Si entran 100 kg a $2.000/kg y 200 kg a $3.000/kg y todo sigue en stock, el costo promedio es $800.000 ÷ 300 kg. Al confirmar una venta se guarda el costo aplicado a sus líneas para que futuras compras no cambien la utilidad histórica. Mantener precisión en el cálculo y redondear el total monetario al registrarlo.
- Si hay ventas pendientes de sincronizar para esa caja, el cierre definitivo queda pendiente hasta que se sincronicen o se resuelvan sus incidencias.

## HU-07 · Consultar historial de ventas e inventario

**Estado:** En desarrollo. [Bitácora de HU-07](../adr/HU-07-seguimiento.md).

Como usuario autorizado, quiero consultar los movimientos para investigar diferencias y entender qué operación cambió el saldo.

- El historial registra ventas, compras, correcciones, devoluciones, anulaciones, mermas y diferencias de conteo. Cada movimiento conserva fecha, usuario, tipo, producto y cantidad cuando aplique, motivo cuando corresponda y referencia a la operación de origen.
- Se puede filtrar por fecha, producto, usuario y tipo de movimiento. Una salida por venta enlaza con su venta. Una corrección enlaza con el registro original.
- En Logs el administrador consulta la actividad de su negocio por día en Colombia. Puede identificar al usuario que modificó una presentación, registró stock, confirmó una venta o guardó la foto del comprobante. El historial mantiene el evento aunque caduque la imagen.
- Los usuarios consultan el historial según sus permisos. Los eventos confirmados se conservan y cualquier corrección deja su propio registro.

## HU-08 · Registrar ventas sin conexión

Como vendedor, quiero seguir registrando ventas durante cortes de internet para sincronizarlas cuando vuelva la conexión.

- Con una sesión ya iniciada y el catálogo necesario cargado localmente, puedo capturar ventas usando los productos, precios, stock conocido, clientes y medios disponibles en el equipo. Si un cliente nuevo es necesario, se captura nombre y identificación como parte de la venta pendiente.
- Cada venta queda guardada en el equipo con un identificador único y estado pendiente, incluso si se recarga o reinicia la aplicación. La pantalla identifica el inventario como último saldo conocido y refleja las ventas pendientes del propio equipo.
- Al reconectar, cada venta se envía con su identificador, fecha original, líneas, pagos o saldo pendiente. El servidor valida con el saldo y la configuración vigentes, registra la operación una sola vez y devuelve el stock confirmado.
- Si cambió el stock disponible o hay otro conflicto, la venta queda visible con el motivo para revisión. El sistema conserva lo capturado, evita el doble descuento y solicita una resolución antes de contabilizarla. La configuración, ajustes de inventario, consultas financieras y cierre definitivo requieren conexión.

## HU-09 · Evaluar e integrar facturación electrónica

Como administrador, quiero que el sistema pueda emitir facturas electrónicas cuando se apruebe una opción para el negocio.

- En la segunda entrega se comparan opciones para Colombia por costo inicial y recurrente, requisitos y cobertura DIAN, integración, ambiente de pruebas y soporte operativo. La evaluación documenta fuentes vigentes, fecha y limitaciones de cada opción.
- Se presenta la comparación a una persona autorizada y se registra su aprobación explícita antes de seleccionar proveedor, contratar o implementar la integración.
- Con la opción aprobada, se define el alcance de emisión, datos exigidos, estados, reintentos sin duplicados y trazabilidad entre la factura y la venta. Se valida en el ambiente de pruebas antes de activar la emisión en producción.

## Decisiones de implementación para revisar

- Se propone promedio ponderado móvil como interpretación de sumar las compras a distintos valores. Conservar precisión y probar ventas parciales, devoluciones y correcciones.
- En la primera entrega el stock se lleva por unidad base. Si el negocio necesita distinguir físicamente costales cerrados de peso suelto o exigir el despacho de un empaque intacto, confirmar esa regla antes de implementar el control por empaque.
- Las operaciones a plazo aquí corresponden a compras y ventas con saldo pendiente. La fecha acordada se puede escoger al registrar cada operación.

## Uso en tablet

- HU-01 permite al administrador eliminar y restaurar productos con confirmación e historial. El retiro requiere saldo cero y ningún pedido pendiente de recepción.
- HU-04 permite compartir el recibo original en PDF mediante el selector del equipo o descargarlo para adjuntarlo.
- La instalación abre AlPos en una ventana propia y avisa al perder conexión. La venta sin conexión de HU-08 sigue pendiente.
