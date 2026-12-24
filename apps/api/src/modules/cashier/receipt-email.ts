import type { StoredSale } from '../sales/postgres-sale-repository';

type Receipt = StoredSale & { description?: string | null; customerName: string; reference: string; pending: string; net: string;
  payments: { method: string; date: string; amount: string }[]; loss: { amount: string; reason: string } | null };

const dateTime = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota',
});
const integer = new Intl.NumberFormat('es-CO');

function cop(amount: string) {
  const [whole, fraction] = amount.split('.');
  return '$ ' + integer.format(BigInt(whole)) + (fraction ? ',' + fraction : '');
}

type Row = {
  kind: 'merchant' | 'heading' | 'info' | 'section' | 'item' | 'amount' | 'total' | 'footer';
  text: string;
  amount?: string;
};

export function receiptRows({ description, customerName, reference, pending, payments, loss, net, registeredAt, sale }: Receipt, businessName: string, cancelled = false) {
  const rows: Row[] = [
    { kind: 'merchant', text: businessName },
    { kind: 'heading', text: cancelled ? 'VENTA CANCELADA' : 'Recibo de venta' },
    { kind: 'info', text: `Fecha: ${dateTime.format(new Date(registeredAt))} (Colombia)` },
    { kind: 'info', text: `Referencia: ${reference}` },
    { kind: 'info', text: `Cliente: ${customerName}` },
    ...(description ? description.split(/\r\n?|\n/).map(text => ({ kind: 'info' as const, text })) : []),
    { kind: 'section', text: 'Productos' },
  ];
  for (const { movement, productName, unitPrice, lineTotal } of sale.lines) {
    const quantity = `${movement.quantity.replace('.', ',')} × ${movement.formatName}`;
    rows.push(
      { kind: 'item', text: productName ?? movement.productId },
      { kind: 'amount', text: unitPrice ? `${quantity} a ${cop(unitPrice)}` : quantity, amount: cop(lineTotal) },
    );
  }
  rows.push({ kind: 'total', text: cancelled ? 'Total original' : 'Total', amount: cop(sale.total) + ' COP' },
    { kind: 'section', text: cancelled ? 'Pagos anulados' : 'Pagos registrados' });
  for (const payment of sale.payments) {
    rows.push({ kind: 'amount', text: payment.methodName + ' · ' + payment.destinationName, amount: cop(payment.amount) });
  }
  if (!sale.payments.length) rows.push({ kind: 'info', text: 'Sin pagos registrados al confirmar.' });
  if (!cancelled && sale.settlement.status === 'credit') {
    rows.push({ kind: 'section', text: 'Venta a crédito' }, { kind: 'amount', text: 'Saldo al confirmar', amount: cop(sale.settlement.balance) },
      { kind: 'info', text: 'Vence: ' + sale.settlement.dueDate });
    for (const payment of payments) {
      rows.push({ kind: 'amount', text: 'Abono · ' + payment.method + ' · ' + dateTime.format(new Date(payment.date)),
        amount: cop(payment.amount) });
    }
    if (loss) rows.push({ kind: 'amount', text: 'Pérdida · ' + loss.reason, amount: cop(loss.amount) });
    if (net !== sale.total) rows.push({ kind: 'amount', text: 'Total neto', amount: cop(net) });
    rows.push({ kind: 'total', text: 'Saldo pendiente', amount: cop(pending) });
  }
  rows.push({ kind: 'footer', text: cancelled ? 'Sin efecto · Saldo pendiente $0' : '¡Gracias por tu compra!' });
  return rows;
}

export function receiptEmail(rows: Row[]) {
  return rows.map(({ kind, text, amount }) => {
    const prefix = kind === 'total' || kind === 'section' ? '\n' : '';
    return prefix + text + (amount ? ': ' + amount : '');
  }).join('\n');
}
