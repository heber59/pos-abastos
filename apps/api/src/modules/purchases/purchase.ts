import { readDate } from '../../domain/calendar-date';
import {
  addDecimals,
  readNonNegativeDecimal,
  subtractDecimals,
  writeDecimal,
  type Decimal,
} from '../../domain/decimal';
import type { MovementSnapshot, Product } from '../catalog/product';

export type PurchaseLineInput = {
  readonly unit: string;
  readonly quantity: string;
  readonly product: Product;
  readonly loss?: string;
  readonly destination?: string;
  readonly lineCost: string;
};

export type PurchaseInput = {
  readonly date: string;
  readonly lines: readonly PurchaseLineInput[];
  readonly paidAmount: string;
  readonly dueDate?: string;
};

export type PurchaseLine = {
  readonly movement: MovementSnapshot;
  readonly loss?: { quantity: string; destination: string; netBase: string };
  readonly lineCost: string;
};

export type PurchasePayment = {
  readonly paidAmount: string;
  readonly balance: string;
} & (
  | { readonly status: 'paid' }
  | { readonly status: 'partial' | 'debt'; readonly dueDate: string }
);

export type Purchase = {
  readonly date: string;
  readonly lines: readonly PurchaseLine[];
  readonly total: string;
  readonly payment: PurchasePayment;
};

export function capturePurchase(input: PurchaseInput): Purchase {
  const date = readDate(input.date, 'Fecha de compra');
  if (input.lines.length === 0) {
    throw new RangeError('La compra requiere al menos una línea');
  }

  let total: Decimal = { coefficient: 0n, scale: 0 };
  const lines: PurchaseLine[] = [];
  for (const line of input.lines) {
    const movement = line.product.captureStock(line.unit, line.quantity);
    const lineCost = readNonNegativeDecimal(line.lineCost, 'Costo de la línea');
    total = addDecimals(total, lineCost);
    const lost = readNonNegativeDecimal(line.loss ?? '0', 'Merma');
    const net = subtractDecimals(readNonNegativeDecimal(line.quantity, 'Cantidad'), lost);
    if (net.coefficient <= 0n) throw new RangeError('La merma debe ser menor que la cantidad comprada');
    const destination = line.destination ?? 'discard';
    if (!['discard', 'donate'].includes(destination)) throw new RangeError('Revisa el destino de la merma');
    const loss = lost.coefficient === 0n ? {} : { loss: {
      quantity: writeDecimal(lost), destination,
      netBase: line.product.captureStock(line.unit, writeDecimal(net)).normalizedQuantity,
    } };
    lines.push(Object.freeze({ movement, ...loss, lineCost: writeDecimal(lineCost) }));
  }

  const paid = readNonNegativeDecimal(input.paidAmount, 'Monto pagado');
  const balance = subtractDecimals(total, paid);
  if (balance.coefficient < 0n) {
    throw new RangeError('El monto pagado supera el total de la compra');
  }

  const paymentAmounts = { paidAmount: writeDecimal(paid), balance: writeDecimal(balance) };
  const payment = Object.freeze<PurchasePayment>(
    balance.coefficient === 0n
      ? { ...paymentAmounts, status: 'paid' }
      : {
          ...paymentAmounts,
          status: paid.coefficient === 0n ? 'debt' : 'partial',
          dueDate: readDate(input.dueDate, 'Fecha de vencimiento'),
        },
  );

  return Object.freeze({
    date,
    lines: Object.freeze(lines),
    total: writeDecimal(total),
    payment,
  });
}
