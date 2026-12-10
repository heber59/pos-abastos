import { createHash } from 'node:crypto';
import { readNonNegativeDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import type { ProductImage } from '../catalog/product-image';
import { PostgresCustomerRepository } from '../customers/postgres-customer-repository';
import { PostgresPaymentSettingsRepository } from '../payments/postgres-payment-settings-repository';
import { PostgresSaleConfirmation } from '../sales/postgres-sale-confirmation';
import { capturePaidSale, type Sale } from '../sales/sale';
import type { StaffPrincipal } from '../staff/staff-principal';
import { cashIds, CashRegister, CashUnavailableError, PaymentUnavailableError } from './cash-register';

type CashSaleLine = {
  productId: string;
  formatId: string;
  quantity: string;
  unitPrice?: string;
  totalPrice?: string;
  effectiveBaseQuantity?: string;
};

export type CashSaleInput = {
  saleId: string; customerId: string; destinationId?: string; lines: CashSaleLine[]; photo?: ProductImage;
};

export class CashSaleService {
  constructor(private readonly confirmation: PostgresSaleConfirmation) {}

  async confirm(principal: StaffPrincipal, input: CashSaleInput) {
    const { businessId, staffId } = principal;
    const customerId = validateId(input.customerId);
    const destinationId = validateId(input.destinationId ?? cashIds.destinationId);
    const { photo } = input;
    if (photo && destinationId === cashIds.destinationId) throw new RangeError('La foto aplica solo a transferencias.');
    const supportId = photo ? createHash('sha256').update(photo.data).digest('hex') : undefined;
    const lines = input.lines.map((line) => {
      if ((line.unitPrice === undefined) === (line.totalPrice === undefined)) {
        throw new RangeError('Indica el precio por formato o el total negociado.');
      }
      return {
        productId: validateId(line.productId), formatId: validateId(line.formatId),
        quantity: canonical(line.quantity), unitPrice: canonicalOptional(line.unitPrice),
        totalPrice: canonicalOptional(line.totalPrice), effectiveBaseQuantity: canonicalOptional(line.effectiveBaseQuantity),
      };
    });
    return this.confirmation.confirm(businessId, input.saleId, staffId, {
      matches: (sale) => matchesPaidSale(sale, customerId, destinationId, lines, supportId),
      async build(client) {
        const payment = await new CashRegister(new PostgresPaymentSettingsRepository(client))
          .readPayment(businessId, destinationId, true);
        if (!payment) {
          throw destinationId === cashIds.destinationId ? new CashUnavailableError()
            : new PaymentUnavailableError('Selecciona un destino de transferencia activo');
        }
        if (destinationId !== cashIds.destinationId && !photo) {
          throw new RangeError('Adjunta una foto del comprobante de transferencia.');
        }
        const customer = await new PostgresCustomerRepository(client).findById(businessId, customerId, { lock: true });
        if (!customer) throw new RangeError('El cliente no está activo en este negocio');
        const products = await new PostgresProductRepository(client).lockProductsForSale(
          businessId, [...new Set(lines.map(({ productId }) => productId))],
        );
        const byId = new Map(products.map((product) => [product.id, product]));
        return capturePaidSale({
          customerId,
          lines: lines.map((line) => {
            const product = byId.get(line.productId);
            if (!product) throw new RangeError('El producto no pertenece al negocio');
            return { ...line, product };
          }),
        }, payment.settings, { methodId: payment.method.id, destinationId, supportId });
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

function matchesPaidSale(
  sale: Sale, customerId: string, destinationId: string, lines: CashSaleLine[], supportId?: string,
): boolean {
  const [payment] = sale.payments;
  return sale.customerId === customerId && sale.settlement.status === 'paid'
    && sale.payments.length === 1 && payment.destinationId === destinationId && payment.supportId === supportId
    && sale.lines.length === lines.length
    && sale.lines.every(({ movement, unitPrice, lineTotal }, index) => {
      const line = lines[index];
      return movement.productId === line.productId && movement.formatId === line.formatId
        && movement.quantity === line.quantity && unitPrice === line.unitPrice
        && (unitPrice === undefined ? lineTotal === line.totalPrice : true)
        && (movement.kind === 'variable-weight' ? movement.effectiveBaseQuantity : undefined)
          === line.effectiveBaseQuantity;
    });
}
