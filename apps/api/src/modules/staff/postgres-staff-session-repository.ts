import { createOpaqueToken, hashToken } from '../../domain/opaque-token';
import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import type { StaffPrincipal, VerifiedStaffIdentity } from './staff-principal';
import type { SellerPermission } from './seller-permissions';

export type IssuedStaffSession = {
  readonly token: string;
  readonly expiresAt: string;
};

export class PostgresStaffSessionRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  /** Solo para un mecanismo de acceso que ya comprobó la identidad. */
  async issue(
    identity: VerifiedStaffIdentity, businessId: string, expiresAt: Date,
  ): Promise<IssuedStaffSession | null> {
    validateId(identity.staffId);
    validateId(businessId);
    if (!Number.isFinite(expiresAt.getTime())) {
      throw new RangeError('El vencimiento de sesión debe ser una fecha válida');
    }

    const token = createOpaqueToken();
    const expiration = expiresAt.toISOString();
    const result = await this.database.query(
      `INSERT INTO staff_sessions (token_hash, business_id, staff_id, expires_at)
       SELECT $1, membership.business_id, membership.staff_id, $4::timestamptz
       FROM (
         SELECT business_id, staff_id FROM staff_memberships
         WHERE business_id = $2 AND staff_id = $3 AND active
         FOR SHARE
       ) AS membership
       WHERE $4::timestamptz > clock_timestamp()`,
      [hashToken(token), businessId, identity.staffId, expiration],
    );
    return result.rowCount === 1 ? Object.freeze({ token, expiresAt: expiration }) : null;
  }

  async resolve(token: string): Promise<StaffPrincipal | null> {
    if (!isSessionToken(token)) return null;
    const result = await this.database.query<StaffPrincipal & { seller_permissions: SellerPermission[] | null }>(
      `SELECT s.business_id AS "businessId", s.staff_id AS "staffId", m.role, m.seller_permissions
       FROM staff_sessions AS s
       JOIN staff_memberships AS m USING (business_id, staff_id)
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL
         AND s.expires_at > clock_timestamp() AND m.active`,
      [hashToken(token)],
    );
    const row = result.rows[0];
    if (!row) return null;
    const { seller_permissions, ...principal } = row;
    return Object.freeze(seller_permissions === null ? principal : { ...principal, permissions: seller_permissions });
  }

  async revoke(token: string): Promise<boolean> {
    if (!isSessionToken(token)) return false;
    const result = await this.database.query(
      `UPDATE staff_sessions SET revoked_at = clock_timestamp()
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [hashToken(token)],
    );
    return result.rowCount === 1;
  }
}

function isSessionToken(token: string): boolean {
  return typeof token === 'string' && token.length === 43 && /^[\w-]+$/.test(token);
}
