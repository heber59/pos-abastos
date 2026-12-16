import type { StoredSale } from '../sales/postgres-sale-repository';

type Receipt = StoredSale & { customerName: string };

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

export function receiptRows({ customerName, saleId, registeredAt, sale }: Receipt, businessName: string, cancelled = false) {
  const rows: Row[] = [
    { kind: 'merchant', text: businessName },
    { kind: 'heading', text: cancelled ? 'VENTA CANCELADA' : 'Recibo de venta' },
    { kind: 'info', text: `Fecha: ${dateTime.format(new Date(registeredAt))} (Colombia)` },
    { kind: 'info', text: `Referencia: ${saleId}` },
    { kind: 'info', text: `Cliente: ${customerName}` },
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
    rows.push({ kind: 'amount', text: 'Saldo al confirmar', amount: cop(sale.settlement.balance) },
      { kind: 'info', text: 'Vence: ' + sale.settlement.dueDate });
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
