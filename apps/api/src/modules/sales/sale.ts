import { readDate } from '../../domain/calendar-date';
import {
  addDecimals,
  multiplyDecimals,
  readNonNegativeDecimal,
  readPositiveDecimal,
  subtractDecimals,
  writeDecimal,
  type Decimal,
} from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import type { MovementInput, MovementSnapshot, Product } from '../catalog/product';
import type { PaymentSettings } from '../payments/payment-settings';

type SaleLineInput = Omit<MovementInput, 'operation'> & {
  readonly product: Product;
  readonly unitPrice?: string;
  readonly totalPrice?: string;
};

type SalePaymentInput = {
  readonly methodId: string;
  readonly destinationId: string;
  readonly amount: string;
  readonly reference?: string;
  readonly supportId?: string;
};

type SalePayment = SalePaymentInput & {
  readonly methodName: string;
  readonly destinationName: string;
};

export type SaleInput = {
  readonly customerId: string;
  readonly lines: readonly SaleLineInput[];
  readonly payments: readonly SalePaymentInput[];
  readonly dueDate?: string;
};

type SaleLine = {
  readonly movement: MovementSnapshot;
  readonly productName?: string;
  readonly unitPrice?: string;
  readonly lineTotal: string;
};

type Settlement =
  | { readonly status: 'paid'; readonly balance: '0' }
  | { readonly status: 'credit'; readonly balance: string; readonly dueDate: string };

export type Sale = {
  readonly customerId: string;
  readonly lines: readonly SaleLine[];
  readonly total: string;
  readonly payments: readonly SalePayment[];
  readonly paidAmount: string;
  readonly settlement: Settlement;
};

export function captureSale(input: SaleInput, settings: PaymentSettings): Sale {
  return captureWithPayments(input, settings, () => input.payments);
}

export function capturePaidSale(
  input: Omit<SaleInput, 'payments' | 'dueDate'>, settings: PaymentSettings,
  payment: Pick<SalePaymentInput, 'methodId' | 'destinationId' | 'supportId'>,
): Sale {
  return captureWithPayments(input, settings, (amount) => [{ ...payment, amount }]);
}

function captureWithPayments(
  input: Omit<SaleInput, 'payments'>, settings: PaymentSettings,
  paymentsFor: (total: string) => readonly SalePaymentInput[],
): Sale {
  const customerId = validateId(input.customerId);
  if (input.lines.length === 0) {
    throw new RangeError('La venta requiere al menos una línea');
  }

  let total: Decimal = { coefficient: 0n, scale: 0 };
  const lines: SaleLine[] = [];
  for (const { product, formatId, quantity, effectiveBaseQuantity, unitPrice, totalPrice } of input.lines) {
    if ((unitPrice === undefined) === (totalPrice === undefined)) {
      throw new RangeError('Indica el precio por formato o el total negociado.');
    }
    const movement = product.captureMovement({ operation: 'sale', formatId, quantity, effectiveBaseQuantity });
    const price = readNonNegativeDecimal(unitPrice ?? totalPrice ?? '', unitPrice === undefined ? 'Total negociado' : 'Precio por formato');
    const lineTotal = unitPrice === undefined
      ? price
      : multiplyDecimals(readPositiveDecimal(movement.quantity, 'Cantidad'), price);
    total = addDecimals(total, lineTotal);
    lines.push(Object.freeze({
      movement, productName: product.configuration.name, lineTotal: writeDecimal(lineTotal),
      ...(unitPrice === undefined ? {} : { unitPrice: writeDecimal(price) }),
    }));
  }

  let paid: Decimal = { coefficient: 0n, scale: 0 };
  const payments: SalePayment[] = [];
  for (const payment of paymentsFor(writeDecimal(total))) {
    const { method, destination } = settings.selectForNewPayment(payment.methodId, payment.destinationId);
    const amount = readPositiveDecimal(payment.amount, 'Monto del cobro');
    const reference = readReference(payment.reference);
    if (method.requiresReference && reference === undefined) {
      throw new RangeError('El medio de pago requiere referencia');
    }
    if (method.requiresSupport && payment.supportId === undefined) {
      throw new RangeError('El medio de pago requiere soporte');
    }
    paid = addDecimals(paid, amount);
    payments.push(Object.freeze({
      methodId: method.id,
      methodName: method.name,
      destinationId: destination.id,
      destinationName: destination.name,
      amount: writeDecimal(amount),
      ...(reference === undefined ? {} : { reference }),
      ...(payment.supportId === undefined ? {} : { supportId: validateId(payment.supportId) }),
    }));
  }

  const balance = subtractDecimals(total, paid);
  if (balance.coefficient < 0n) {
    throw new RangeError('Los cobros superan el total de la venta');
  }
  const settlement = Object.freeze<Settlement>(
    balance.coefficient === 0n
      ? { status: 'paid', balance: '0' }
      : {
          status: 'credit',
          balance: writeDecimal(balance),
          dueDate: readDate(input.dueDate, 'Fecha de vencimiento'),
        },
  );
  return Object.freeze({
    customerId, lines: Object.freeze(lines), total: writeDecimal(total),
    payments: Object.freeze(payments), paidAmount: writeDecimal(paid), settlement,
  });
}

function readReference(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RangeError('La referencia debe tener contenido');
  }
  return value.trim();
}
