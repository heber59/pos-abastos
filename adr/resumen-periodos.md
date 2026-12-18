# HU-02, HU-04, HU-05 y HU-06 · Merma y cierre por período

2026-12-18 · Desarrollo en la rama compartida codex/guia-acceso. Coordinación separa la entrega y registra el PR. Leídos AGENTS.md, flow.md, documentos raíz, pos-desarrollo, HU, ADR 0003, 0013 y menú-resumen.

- Compra de contado o a crédito. Se mantienen cantidad bruta y costo acordado. El inventario recibe la cantidad aprovechable. La merma se clasifica como descarte o donación y debe ser menor que lo recibido porque la entrada exige stock positivo.
- El día, semana desde lunes y mes son los actuales de Bogotá. Stock y deudas son saldos actuales. Los vencimientos y movimientos usan el período seleccionado. Las ventas se atribuyen al registro, incluidos créditos. Se muestra lo pagado acumulado y se descuentan devoluciones, bajas y cancelaciones sin contar abonos como ingresos nuevos.
- El corte es un informe actualizable. Reutiliza la impresión del recibo, Bluetooth en Android y el PDF compartible. No cierra caja contable, bloquea ventas ni reinicia cifras.
- La migración 044 congela el promedio ponderado por unidad base en la salida. Para ventas anteriores lo reconstruye cronológicamente. Las entradas manuales o traslados sin costo pueden impedir el cálculo y entonces se avisa. La ganancia corresponde a ventas netas menos costo, sin gastos operativos. Se conserva el costo total de compra repartido entre las unidades aprovechables.

## Evidencia y traspaso

Pasaron bun run build en apps/api, siete pruebas de purchases.test.cjs, las integraciones de sale-confirmation, loans y purchase-confirmation en PostgreSQL descartable y report.test.mjs en web. La integración compró 1000 kg, donó 1 kg, verificó 999 kg disponibles y dos ventas con otra compra intermedia. El costo de la primera se conservó y el segundo promedió 200 COP/kg. Se verificaron crédito parcial, cancelación, semana y mes.

Pendientes de evaluación independiente y UX/UI en dispositivo real. Medir tiempos con históricos voluminosos, pues el cálculo recorre los movimientos del producto. Quedan para revisión humana las limitaciones en la merma total y los costos de traslados o entradas sin precio. No se envió correo ni se imprimió físicamente.

Integración en codex/resumen-periodos después de codex/ventas-recibos. El usuario confirmó que la merma reduce las existencias.

## Corrección de revisión · 2026-12-18 · codex/revision-operativa

Desarrollo revisó AGENTS.md, flow.md y pos-desarrollo. La migración 046 pondera devoluciones aptas y cancelaciones al costo de la venta original. Para movimientos anteriores a 044 se reconstruye el promedio durante el recorrido. La merma de un pedido pendiente se especifica cuando llega la mercancía. Si es igual o superior a la entrega, la operación se rechaza antes del ajuste de deuda.

La primera ejecución evidenció que una aserción global de auditoría contaba la devolución del nuevo negocio de prueba. Se acotó por negocio. Pasaron compilación API e integraciones de ventas, compras y préstamos con PostgreSQL. Se comprobó el costo promedio de 150 COP tras una devolución y 175 tras una cancelación. Recibir 4 de 10 kg con merma de 4 o 5 preservó el pedido pendiente. Con merma de 1 ingresaron 3 kg y la deuda reflejó los 4 recibidos. Pendiente revisión UX en dispositivo y decisión humana.

Coordinación y evaluación UX · HU-03/04/06/07 · codex/revision-operativa
Se revisaron localmente en Chrome a 320 px portada, guía y login. Se ve
Iniciar sesión en ambas páginas públicas y el ojo en el formulario. Con datos
sintéticos, al seleccionar dos de tres productos se vio Vender (2) y se abrió
la captura de cliente con dos líneas. Se ajustaron las marcas de selección,
el botón de venta y la casilla de pago mixto. El PDF usa el número de recibo.
La preparación del envío de merma desde la acción de recepción se incluyó
en codex/perfiles y aquí se conectó el formulario. Se mantiene la revisión
humana y la comprobación en equipos físicos como pendientes.

Validación final. En PostgreSQL 19 desechable se ejecutó scripts/migrate.mjs
en cada base de la pila, primero hasta 042 y luego 043 recibos, 044 costos,
045 permisos y 046 costos de reingreso. Repetir no aplicó cambios. Se verificó
en ambas secuencias el paso de 9999999999999999 a 1. Se actualizó la aserción
de contrato HTTP tras añadir la referencia al PDF. Resultado final de bun run
test en API y web y bun run test:postgres en API, 46 + 22 + 21 aprobadas.
Ambas compilaciones pasaron. Orden de revisión #113, #114, #115, #116 y
codex/revision-operativa. Aplicar la pila completa antes de usar las ganancias.
