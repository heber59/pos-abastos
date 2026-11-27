import {
  addDecimals,
  readNonNegativeDecimal,
  subtractDecimals,
  writeDecimal,
  type Decimal,
} from '../../domain/decimal';
import type { MovementInput, MovementSnapshot, Product } from '../catalog/product';

export type PurchaseLineInput = Omit<MovementInput, 'operation'> & {
  readonly product: Product;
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
    const movement = line.product.captureMovement({
      operation: 'purchase',
      formatId: line.formatId,
      quantity: line.quantity,
      effectiveBaseQuantity: line.effectiveBaseQuantity,
    });
    const lineCost = readNonNegativeDecimal(line.lineCost, 'Costo de la línea');
    total = addDecimals(total, lineCost);
    lines.push(Object.freeze({ movement, lineCost: writeDecimal(lineCost) }));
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

function readDate(value: string | undefined, field: string): string {
  if (typeof value === 'string' && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) {
      return value;
    }
  }
  throw new RangeError(`${field} debe ser una fecha válida con formato AAAA-MM-DD`);
}
