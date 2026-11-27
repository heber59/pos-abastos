import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import {
  createBusinessBranding, type BusinessBranding, type BusinessPalette,
} from './business-branding';

export type StoredBusinessBranding = {
  readonly branding: BusinessBranding;
  readonly revision: number;
};

type BrandingRow = {
  name: string;
  logo_reference: string | null;
  palette: BusinessPalette;
  revision: number;
};

const BRANDING_COLUMNS = 'name, logo_reference, palette, revision';

export class PostgresBusinessBrandingRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async create(businessId: string, branding: BusinessBranding): Promise<StoredBusinessBranding> {
    const result = await this.database.query<BrandingRow>(
      `INSERT INTO business_branding (business_id, name, logo_reference, palette)
       VALUES ($1, $2, $3, $4)
       RETURNING ${BRANDING_COLUMNS}`,
      [validateId(businessId), branding.name, branding.logoReference, branding.palette],
    );
    return restoreBranding(result.rows[0]);
  }

  async findByBusiness(businessId: string): Promise<StoredBusinessBranding | null> {
    const result = await this.database.query<BrandingRow>(
      `SELECT ${BRANDING_COLUMNS} FROM business_branding WHERE business_id = $1`,
      [validateId(businessId)],
    );
    return result.rows[0] ? restoreBranding(result.rows[0]) : null;
  }

  async replace(
    businessId: string,
    branding: BusinessBranding,
    expectedRevision: number,
  ): Promise<StoredBusinessBranding | null> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
      throw new RangeError('La revisión anterior debe ser un entero positivo');
    }
    const result = await this.database.query<BrandingRow>(
      `UPDATE business_branding
       SET name = $2, logo_reference = $3, palette = $4, revision = revision + 1
       WHERE business_id = $1 AND revision = $5
       RETURNING ${BRANDING_COLUMNS}`,
      [validateId(businessId), branding.name, branding.logoReference, branding.palette, expectedRevision],
    );
    return result.rows[0] ? restoreBranding(result.rows[0]) : null;
  }
}

function restoreBranding(row: BrandingRow): StoredBusinessBranding {
  return {
    branding: createBusinessBranding({
      name: row.name,
      logoReference: row.logo_reference,
      palette: row.palette,
    }),
    revision: row.revision,
  };
}
