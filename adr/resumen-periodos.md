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
