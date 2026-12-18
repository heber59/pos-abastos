import { randomUUID } from 'node:crypto';
import type { BusinessPrincipal } from '../../domain/business-principal';
import type { PostgresProductRepository, StoredProduct } from './postgres-product-repository';
import { Product, type ProductConfiguration } from './product';

/** Contexto interno que debe entregar la sesión verificada de la API. */
export type CatalogPrincipal = BusinessPrincipal & { readonly permissions?: readonly string[] };

type ProductRepository = Pick<PostgresProductRepository, 'create' | 'findById' | 'update'>;

export class CatalogAccessDeniedError extends Error {
  constructor() {
    super('La configuración del catálogo requiere un administrador del negocio');
    this.name = 'CatalogAccessDeniedError';
  }
}

export class CatalogRevisionConflictError extends Error {
  constructor() {
    super('El producto cambió. Consulta la revisión vigente antes de editarlo');
    this.name = 'CatalogRevisionConflictError';
  }
}

export class CatalogService {
  constructor(private readonly repository: ProductRepository) {}

  async create(
    principal: CatalogPrincipal | null,
    configuration: ProductConfiguration,
  ): Promise<StoredProduct> {
    const businessId = requireAdministrator(principal);
    const product = Product.create(randomUUID(), configuration);
    return this.repository.create(businessId, product);
  }

  async findById(
    principal: CatalogPrincipal | null,
    productId: string,
  ): Promise<StoredProduct | null> {
    const businessId = requireAdministrator(principal);
    return this.repository.findById(businessId, productId);
  }

  async edit(
    principal: CatalogPrincipal | null,
    productId: string,
    expectedRevision: number,
    updates: Partial<ProductConfiguration>,
  ): Promise<StoredProduct | null> {
    const businessId = requireAdministrator(principal);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
      throw new RangeError('La revisión anterior debe ser un entero positivo');
    }
    const current = await this.repository.findById(businessId, productId);
    if (!current) {
      return null;
    }
    if (current.revision !== expectedRevision) {
      throw new CatalogRevisionConflictError();
    }

    const updated = await this.repository.update(
      businessId, current.product.edit(updates), expectedRevision,
    );
    if (!updated) {
      throw new CatalogRevisionConflictError();
    }
    return updated;
  }
}

function requireAdministrator(principal: CatalogPrincipal | null): string {
  if (
    !principal || (principal.role !== 'administrator' && !principal.permissions?.includes('products')) ||
    typeof principal.businessId !== 'string' ||
    principal.businessId.length === 0 ||
    principal.businessId !== principal.businessId.trim()
  ) {
    throw new CatalogAccessDeniedError();
  }
  return principal.businessId;
}
