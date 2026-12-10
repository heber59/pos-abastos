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

export function receiptEmail({ customerName, saleId, registeredAt, sale }: Receipt) {
  const items = sale.lines.map(({ movement, productName, unitPrice, lineTotal }) => {
    const name = productName ?? movement.productId;
    const quantity = `${movement.quantity.replace('.', ',')} × ${movement.formatName}`;
    return unitPrice === undefined
      ? `${name} · ${quantity} · Total negociado: ${cop(lineTotal)}`
      : `${name} · ${quantity} a ${cop(unitPrice)} · ${cop(lineTotal)}`;
  });
  const payments = sale.payments.map(({ methodName, destinationName, amount }) =>
    `${methodName} · ${destinationName} · ${cop(amount)}`);
  return [
    `Hola, ${customerName}.`,
    '',
    'Recibo de venta',
    `Fecha: ${dateTime.format(new Date(registeredAt))} (Colombia)`,
    `Referencia: ${saleId}`,
    '',
    ...items,
    '',
    ...payments,
    `Total: ${cop(sale.total)} COP`,
    ...(sale.settlement.status === 'credit'
      ? [`Saldo pendiente: ${cop(sale.settlement.balance)} COP · Vence: ${sale.settlement.dueDate}`] : []),
  ].join('\n');
}
