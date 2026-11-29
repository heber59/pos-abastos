import type { Pool } from 'pg';
import type { BusinessRole } from '../../domain/business-principal';
import { validateId } from '../../domain/identifier';

export class PostgresStaffMembershipRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async findActiveRole(businessId: string, staffId: string): Promise<BusinessRole | null> {
    const result = await this.database.query<{ role: BusinessRole }>(
      `SELECT role
       FROM staff_memberships
       WHERE business_id = $1 AND staff_id = $2 AND active`,
      [validateId(businessId), validateId(staffId)],
    );
    return result.rows[0]?.role ?? null;
  }
}
