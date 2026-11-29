import type { BusinessPrincipal } from '../../domain/business-principal';
import { validateId } from '../../domain/identifier';
import { createBusinessBranding, type BusinessBrandingInput } from './business-branding';
import type {
  PostgresBusinessBrandingRepository, StoredBusinessBranding,
} from './postgres-business-branding-repository';

type BrandingRepository = Pick<PostgresBusinessBrandingRepository, 'create' | 'findByBusiness' | 'replace'>;

export class BusinessBrandingAccessDeniedError extends Error {
  constructor() {
    super('El principal no tiene permiso sobre la marca del negocio');
    this.name = 'BusinessBrandingAccessDeniedError';
  }
}

export class BusinessBrandingService {
  constructor(private readonly repository: BrandingRepository) {}

  async read(principal: BusinessPrincipal | null): Promise<StoredBusinessBranding | null> {
    if (principal?.role !== 'administrator' && principal?.role !== 'seller') {
      throw new BusinessBrandingAccessDeniedError();
    }
    return this.repository.findByBusiness(validateId(principal.businessId));
  }

  async create(
    principal: BusinessPrincipal | null,
    input: BusinessBrandingInput,
  ): Promise<StoredBusinessBranding> {
    const businessId = requireAdministrator(principal);
    return this.repository.create(businessId, createBusinessBranding(input));
  }

  async replace(
    principal: BusinessPrincipal | null,
    expectedRevision: number,
    input: BusinessBrandingInput,
  ): Promise<StoredBusinessBranding | null> {
    const businessId = requireAdministrator(principal);
    return this.repository.replace(businessId, createBusinessBranding(input), expectedRevision);
  }
}

function requireAdministrator(principal: BusinessPrincipal | null): string {
  if (principal?.role !== 'administrator') {
    throw new BusinessBrandingAccessDeniedError();
  }
  return validateId(principal.businessId);
}
