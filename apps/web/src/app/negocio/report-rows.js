import { cop, stockLabel, saleDateTime } from '../caja/values.js';

export function reportRows(report, name, gains) {
  const rows = [];
  const add = (text, amount, kind = 'detail') => rows.push({ text, kind, amount });
  const money = amount => amount == null ? 'Costo sin registrar' : cop(amount);
  const label = product => product.name + ' · ' + stockLabel(product);
  add(name || 'Mi negocio', null, 'merchant');
  add(gains ? 'Ganancias por venta' : 'Cierre de ventas', null, 'heading');
  add(report.start === report.finish ? report.start : report.start + ' — ' + report.finish);
  add('Generado el ' + saleDateTime(Date.now()));
  for (const sale of report.sales ?? []) {
    add(sale.customer, cop(sale.total), 'section');
    add(saleDateTime(sale.date));
    for (const item of sale.lines ?? []) add(label(item), cop(item.amount));
    if (Number(sale.loss)) add('Saldo dado de baja', cop(sale.loss));
    add('Pagado a la fecha', cop(sale.paid));
    if (gains) {
      add('Costo de mercancía', money(sale.cost));
      add('Ganancia', money(sale.profit), 'item');
    }
  }
  if (report.products?.length) {
    add('Ventas por producto', null, 'section');
    for (const item of report.products) add(label(item), cop(item.amount));
  }
  if (Number(report.losses)) add('Saldos dados de baja', cop(report.losses));
  add('Total vendido', cop(report.total), 'total');
  add('Ganancia sobre mercancía', money(report.profit), 'total');
  if (report.profit == null) add('Faltan costos de inventario. No se calculó la ganancia total.');
  add('Ventas netas menos costo de mercancía. No incluye gastos operativos.', null, 'footer');
  return rows;
}
