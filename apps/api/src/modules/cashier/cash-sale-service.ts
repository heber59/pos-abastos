import { readNonNegativeDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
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
  unitPrice: string;
  effectiveBaseQuantity?: string;
};

export type CashSaleInput = { saleId: string; customerId: string; destinationId?: string; lines: CashSaleLine[] };

export class CashSaleService {
  constructor(private readonly confirmation: PostgresSaleConfirmation) {}

  async confirm(principal: StaffPrincipal, input: CashSaleInput) {
    const { businessId, staffId } = principal;
    const customerId = validateId(input.customerId);
    const destinationId = validateId(input.destinationId ?? cashIds.destinationId);
    const lines = input.lines.map((line) => ({
      productId: validateId(line.productId), formatId: validateId(line.formatId),
      quantity: canonical(line.quantity), unitPrice: canonical(line.unitPrice),
      effectiveBaseQuantity: line.effectiveBaseQuantity === undefined
        ? undefined : canonical(line.effectiveBaseQuantity),
    }));
    return this.confirmation.confirm(businessId, input.saleId, staffId, {
      matches: (sale) => matchesPaidSale(sale, customerId, destinationId, lines),
      async build(client) {
        const payment = await new CashRegister(new PostgresPaymentSettingsRepository(client))
          .readPayment(businessId, destinationId, true);
        if (!payment) {
          throw destinationId === cashIds.destinationId ? new CashUnavailableError()
            : new PaymentUnavailableError('Selecciona un destino de transferencia activo');
        }
        const customer = await new PostgresCustomerRepository(client).findById(businessId, customerId);
        if (!customer) throw new RangeError('El cliente no pertenece al negocio');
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
        }, payment.settings, { methodId: payment.method.id, destinationId });
      },
    });
  }
}

function canonical(value: string): string {
  return writeDecimal(readNonNegativeDecimal(value, 'Importe o cantidad'));
}

function matchesPaidSale(sale: Sale, customerId: string, destinationId: string, lines: CashSaleLine[]): boolean {
  const [payment] = sale.payments;
  return sale.customerId === customerId && sale.settlement.status === 'paid'
    && sale.payments.length === 1 && payment.destinationId === destinationId && sale.lines.length === lines.length
    && sale.lines.every(({ movement, unitPrice }, index) => {
      const line = lines[index];
      return movement.productId === line.productId && movement.formatId === line.formatId
        && movement.quantity === line.quantity && unitPrice === line.unitPrice
        && (movement.kind === 'variable-weight' ? movement.effectiveBaseQuantity : undefined)
          === line.effectiveBaseQuantity;
    });
}
