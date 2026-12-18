import type { PostgresInventoryRepository } from '../inventory/postgres-inventory-repository';
import type { StaffPrincipal } from '../staff/staff-principal';
import {
  capturePurchase,
  type PurchaseInput,
  type PurchaseLineInput,
} from './purchase';

type ConfirmPurchaseLine = Omit<PurchaseLineInput, 'product'> & {
  readonly productId: string;
};

export type ConfirmPurchaseInput = Omit<PurchaseInput, 'lines'> & {
  readonly purchaseId: string;
  readonly lines: readonly ConfirmPurchaseLine[];
};

export class PurchaseAccessDeniedError extends Error {
  constructor() {
    super('La confirmación de compras requiere un administrador del negocio');
    this.name = 'PurchaseAccessDeniedError';
  }
}

export class PurchaseConfirmationService {
  constructor(private readonly inventory: Pick<PostgresInventoryRepository, 'receivePurchase'>) {}

  async confirm(principal: StaffPrincipal | null, input: ConfirmPurchaseInput) {
    if (!principal || (principal.role !== 'administrator' && !principal.permissions?.includes('inventory'))) {
      throw new PurchaseAccessDeniedError();
    }

    const { businessId, staffId } = principal;
    return this.inventory.receivePurchase(businessId, input.purchaseId, staffId, async (catalog) => {
      const products = await catalog.lockProductsForPurchase(
        businessId, [...new Set(input.lines.map(({ productId }) => productId))],
      );
      const byId = new Map(products.map((product) => [product.id, product]));
      const lines = input.lines.map(({ productId, unit, quantity, lineCost, loss, destination }) => {
        const product = byId.get(productId);
        if (product === undefined) {
          throw new RangeError('Algún producto de la compra no pertenece al catálogo del negocio');
        }
        return { product, unit, quantity, lineCost, loss, destination };
      });
      const purchase = capturePurchase({
        date: input.date, paidAmount: input.paidAmount, dueDate: input.dueDate, lines,
      });
      if (purchase.payment.status !== 'paid') throw new RangeError('Selecciona un proveedor para comprar a crédito');
      return purchase;
    });
  }
}
