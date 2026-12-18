import { createHash } from 'node:crypto';
import { readNonNegativeDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import type { ProductImage } from '../catalog/product-image';
import { PostgresCustomerRepository } from '../customers/postgres-customer-repository';
import { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PostgresSaleConfirmation } from '../sales/postgres-sale-confirmation';
import { capturePaidSale, captureSale, type Sale } from '../sales/sale';
import { PaymentSettings } from '../payments/payment-settings';
import type { StaffPrincipal } from '../staff/staff-principal';
import { cashIds, CashRegister, CashUnavailableError, PaymentUnavailableError } from './cash-register';

type CashSaleLine = {
  productId: string;
  formatId: string;
  quantity: string;
  totalPrice: string;
  effectiveBaseQuantity?: string;
};

export type CashSaleInput = {
  dueDate?: string; cashAmount?: string; transferAmount?: string;
  saleId: string; customerId: string | null; destinationId?: string; lines: CashSaleLine[]; photo?: ProductImage;
};

export class CashSaleService {
  constructor(private readonly confirmation: PostgresSaleConfirmation) {}

  async confirm(principal: StaffPrincipal, input: CashSaleInput) {
    const { businessId, staffId } = principal;
    const customerId = input.customerId === null ? null : validateId(input.customerId);
    const destinationId = validateId(input.destinationId ?? cashIds.destinationId);
    const { photo, dueDate } = input;
    const split = input.cashAmount !== undefined || input.transferAmount !== undefined;
    if (split && (dueDate || destinationId === cashIds.destinationId || !input.cashAmount || !input.transferAmount)) {
      throw new RangeError('Ingresa los dos importes y el destino de transferencia.');
    }
    const amounts = split ? [canonical(input.cashAmount!), canonical(input.transferAmount!)] : undefined;
    if (dueDate !== undefined && (!customerId || input.destinationId !== undefined || photo || !dueDate)) {
      throw new RangeError('El crédito requiere cliente y vencimiento, sin pago inicial.');
    }
    if (photo && destinationId === cashIds.destinationId) throw new RangeError('La foto aplica solo a transferencias.');
    const supportId = photo ? createHash('sha256').update(photo.data).digest('hex') : undefined;
    const lines = input.lines.map((line) => {
      return {
        productId: validateId(line.productId), formatId: validateId(line.formatId),
        quantity: canonical(line.quantity),
        totalPrice: canonical(line.totalPrice), effectiveBaseQuantity: canonicalOptional(line.effectiveBaseQuantity),
      };
    });
    return this.confirmation.confirm(businessId, input.saleId, staffId, {
      matches: (sale) => matchesSale(sale, customerId, destinationId, lines, supportId, dueDate, amounts),
      async build(client) {
        const payment = dueDate ? null : await new CashRegister(new PostgresPaymentSettingsRepository(client))
          .readPayment(businessId, destinationId, true);
        if (!payment && !dueDate) {
          throw destinationId === cashIds.destinationId ? new CashUnavailableError()
            : new PaymentUnavailableError('Selecciona un destino de transferencia activo');
        }
        if (destinationId !== cashIds.destinationId && !photo) {
          throw new RangeError('Adjunta una foto del comprobante de transferencia.');
        }
        if (customerId !== null) {
          const customer = await new PostgresCustomerRepository(client).findById(businessId, customerId, { lock: true });
          if (!customer) throw new RangeError('El cliente no está activo en este negocio');
        }
        const products = await new PostgresProductRepository(client).lockProductsForSale(
          businessId, [...new Set(lines.map(({ productId }) => productId))],
        );
        const byId = new Map(products.map((product) => [product.id, product]));
        const details = {
          customerId,
          lines: lines.map((line) => {
            const product = byId.get(line.productId);
            if (!product) throw new RangeError('El producto no pertenece al negocio');
            return { ...line, product };
          }),
        };
        if (payment && amounts) {
          const cash = await new CashRegister(new PostgresPaymentSettingsRepository(client)).read(businessId, true);
          if (!cash) throw new CashUnavailableError();
          return captureSale({ ...details, payments: [
            { methodId: cash.method.id, destinationId: cashIds.destinationId, amount: amounts[0] },
            { methodId: payment.method.id, destinationId, amount: amounts[1], supportId },
          ] }, payment.settings);
        }
        if (payment) {
          return capturePaidSale(details, payment.settings, { methodId: payment.method.id, destinationId, supportId });
        }
        const credit = captureSale({ ...details, payments: [], dueDate },
          PaymentSettings.create({ offerSalesReceipt: false, methods: [], destinations: [] }));
        const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
        if (!dueDate || dueDate < today) throw new RangeError('El vencimiento debe ser hoy o posterior.');
        return credit;
      },
      async afterInsert(client, { saleId, registeredAt }) {
        if (!photo) return;
        await client.query(
          `INSERT INTO sale_transfer_photos (business_id, sale_id, content_type, data, expires_at)
           VALUES ($1, $2, $3, $4, $5::timestamptz + interval '24 hours')`,
          [businessId, saleId, photo.contentType, photo.data, registeredAt],
        );
      },
    });
  }
}

function canonical(value: string): string {
  return writeDecimal(readNonNegativeDecimal(value, 'Importe o cantidad'));
}

function canonicalOptional(value: string | undefined): string | undefined {
  return value === undefined ? undefined : canonical(value);
}

function matchesSale(
  sale: Sale, customerId: string | null, destinationId: string, lines: CashSaleLine[], supportId?: string, dueDate?: string, amounts?: string[],
): boolean {
  const payment = sale.payments[amounts ? 1 : 0];
  const sameSettlement = dueDate
    ? sale.settlement.status === 'credit' && sale.settlement.dueDate === dueDate && !sale.payments.length
    : sale.settlement.status === 'paid' && sale.payments.length === (amounts ? 2 : 1)
      && (!amounts || (sale.payments[0].destinationId === cashIds.destinationId
        && sale.payments[0].amount === amounts[0] && payment.amount === amounts[1]))
      && payment.destinationId === destinationId && payment.supportId === supportId;
  return sale.customerId === customerId && sameSettlement
    && sale.lines.length === lines.length
    && sale.lines.every(({ movement, unitPrice, lineTotal }, index) => {
      const line = lines[index];
      return movement.productId === line.productId && movement.formatId === line.formatId
        && movement.quantity === line.quantity && unitPrice === undefined && lineTotal === line.totalPrice
        && (movement.kind === 'variable-weight' ? movement.effectiveBaseQuantity : undefined)
          === line.effectiveBaseQuantity;
    });
}
