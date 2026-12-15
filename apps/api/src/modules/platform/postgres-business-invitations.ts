import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { PlatformOperator } from './postgres-platform-operator';
import { validateId } from '../../domain/identifier';
import { hashToken } from '../../domain/opaque-token';
import { insertStaffCredential, lockStaffProvisioning } from '../staff/postgres-staff-credentials';
import { hashNewStaffPassword, normalizeStaffLogin } from '../staff/staff-password';

export type InvitationRecipient = { readonly email: string; readonly expiresAt: string };
export type BusinessInvitation = InvitationRecipient & {
  readonly invitationId: string;
  readonly businessId: string;
  readonly businessName: string;
};

export class BusinessAlreadyExistsError extends Error {
  constructor() {
    super('El identificador de negocio ya existe');
    this.name = 'BusinessAlreadyExistsError';
  }
}

export class PostgresBusinessInvitations {
  constructor(private readonly database: Pick<Pool, 'connect' | 'query'>) {}

  async linkAccount(operator: PlatformOperator, businessId: string, sourceBusinessId: string, login: string, role: string) {
    validateId(businessId);
    validateId(sourceBusinessId);
    if (role !== 'administrator' && role !== 'seller') throw new RangeError('Selecciona un rol válido');
    const normalized = normalizeStaffLogin(login);
    return this.inTransaction(businessId, async (client) => {
      if (!await hasMembership(client, businessId)) return null;
      const source = await client.query<{ staff_id: string; role: string }>(
        `SELECT c.staff_id, m.role FROM staff_credentials c JOIN staff_memberships m USING (business_id, staff_id)
         WHERE c.business_id = $1 AND c.login = $2 AND m.active FOR SHARE OF m`,
        [sourceBusinessId, normalized],
      );
      if (!source.rows[0]) return null;
      if (role === 'administrator' && source.rows[0].role !== 'administrator') {
        throw new RangeError('El acceso administrativo requiere una credencial de administrador');
      }
      // También protege las cuentas independientes que compartían usuario antes de la migración.
      const duplicate = await client.query(
        'SELECT 1 FROM staff_accounts WHERE business_id = $1 AND login = $2 LIMIT 1',
        [businessId, normalized],
      );
      if (duplicate.rows.length) return false;
      return linkMembership(client, operator, businessId, role, sourceBusinessId, source.rows[0].staff_id);
    });
  }

  async createForAdministrator(
    operator: PlatformOperator, sourceBusinessId: string, login: string, businessId: string, businessName: string,
  ) {
    validateId(sourceBusinessId);
    validateId(businessId);
    const normalized = normalizeStaffLogin(login);
    if (!businessName.trim() || businessName.length > 128 || businessId.length > 128) {
      throw new RangeError('Revisa el identificador y el nombre del nuevo negocio');
    }
    return this.inTransaction(businessId, async (client) => {
      // La sucursal de origen puede ser otra membresía vinculada de la misma cuenta.
      const { rows } = await client.query<{ account_business_id: string; account_staff_id: string }>(
        `SELECT a.account_business_id, a.account_staff_id
         FROM staff_accounts a JOIN staff_memberships m USING (business_id, staff_id)
         WHERE a.business_id = $1 AND a.login = $2 AND m.role = 'administrator' AND m.active
         FOR SHARE OF m`,
        [sourceBusinessId, normalized],
      );
      if (rows.length !== 1) return null;
      await registerBusiness(client, operator, businessId, businessName.trim());
      await linkMembership(
        client, operator, businessId, 'administrator', rows[0].account_business_id, rows[0].account_staff_id,
      );
      return { businessId };
    });
  }

  async list(after?: string, limit = 50) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Límite no válido');
    const { rows } = await this.database.query<{
      businessId: string; businessName: string; status: string; activeSellers: number; administrators: string[];
    }>(
      `WITH businesses AS (
         SELECT business_id FROM platform_businesses
         UNION SELECT business_id FROM staff_memberships
       )
       SELECT b.business_id AS "businessId", COALESCE(p.name, brand.name, b.business_id) AS "businessName",
              staff.sellers AS "activeSellers", COALESCE(staff.admins, '{}') AS administrators,
              CASE WHEN i.consumed_at IS NOT NULL THEN 'accepted'
                   WHEN i.expires_at IS NULL OR staff.total > 0 THEN 'active'
                   WHEN i.revoked_at IS NOT NULL THEN 'revoked'
                   WHEN i.expires_at <= clock_timestamp() THEN 'expired' ELSE 'pending' END AS status
       FROM businesses b
       LEFT JOIN platform_businesses p USING (business_id)
       LEFT JOIN business_branding brand USING (business_id)
       JOIN LATERAL (
         SELECT COUNT(*) AS total, (COUNT(*) FILTER (WHERE role = 'seller' AND active))::int AS sellers,
                ARRAY_AGG(login ORDER BY login) FILTER (WHERE role = 'administrator' AND active) AS admins
         FROM staff_accounts WHERE business_id = b.business_id
       ) staff ON true
       LEFT JOIN LATERAL (
         SELECT consumed_at, revoked_at, expires_at FROM business_invitations
         WHERE business_id = b.business_id ORDER BY issued_at DESC, invitation_id DESC LIMIT 1
       ) i ON true
       WHERE ($1::text IS NULL OR b.business_id > $1)
       ORDER BY b.business_id LIMIT $2`,
      [after === undefined ? null : validateId(after), limit + 1],
    );
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items[items.length - 1].businessId : null };
  }

  async accept(token: string, login: string, password: string): Promise<boolean> {
    if (typeof token !== 'string' || token.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(token)) return false;
    const digest = hashToken(token);
    const candidate = await this.database.query<{ business_id: string }>(
      `SELECT business_id FROM business_invitations
       WHERE token_hash = $1 AND revoked_at IS NULL AND consumed_at IS NULL AND expires_at > clock_timestamp()`,
      [digest],
    );
    const businessId = candidate.rows[0]?.business_id;
    if (!businessId) return false;
    const normalized = normalizeStaffLogin(login);
    const { salt, hash } = await hashNewStaffPassword(password);
    try {
      return await this.inTransaction(businessId, async (client) => {
        if (await hasMembership(client, businessId)) return false;
        const consumed = await client.query<{ invitation_id: string }>(
          `UPDATE business_invitations SET consumed_at = clock_timestamp()
           WHERE token_hash = $1 AND business_id = $2 AND revoked_at IS NULL
             AND consumed_at IS NULL AND expires_at > clock_timestamp()
           RETURNING invitation_id`,
          [digest, businessId],
        );
        const invitationId = consumed.rows[0]?.invitation_id;
        if (!invitationId) return false;
        const staffId = await insertStaffCredential(client, businessId, 'administrator', normalized, salt, hash);
        await client.query(
          `INSERT INTO staff_creation_events (business_id, staff_id, assigned_role, invitation_id)
           VALUES ($1, $2, 'administrator', $3)`,
          [businessId, staffId, invitationId],
        );
        return true;
      });
    } finally {
      hash.fill(0);
    }
  }

  async invite(
    operator: PlatformOperator, businessId: string, businessName: string,
    recipient: InvitationRecipient, digest: Buffer,
  ): Promise<BusinessInvitation> {
    return this.inTransaction(businessId, async (client) => {
      await registerBusiness(client, operator, businessId, businessName);
      return this.issue(client, operator, businessId, businessName, recipient, digest);
    });
  }

  async resend(
    operator: PlatformOperator, businessId: string, recipient: InvitationRecipient, digest: Buffer,
  ): Promise<BusinessInvitation | null> {
    return this.inTransaction(businessId, async (client) => {
      await requireUnclaimedBusiness(client, businessId);
      const { rows: [business] } = await client.query<{ name: string }>(
        'SELECT name FROM platform_businesses WHERE business_id = $1',
        [businessId],
      );
      if (!business) return null;
      await revokeCurrent(client, operator, businessId);
      return this.issue(client, operator, businessId, business.name, recipient, digest);
    });
  }

  async revoke(operator: PlatformOperator, businessId: string): Promise<boolean> {
    return this.inTransaction(businessId, (client) => revokeCurrent(client, operator, businessId));
  }

  private async issue(
    client: PoolClient, operator: PlatformOperator, businessId: string, businessName: string,
    recipient: InvitationRecipient, digest: Buffer,
  ): Promise<BusinessInvitation> {
    const invitationId = randomUUID();
    const result = await client.query(
      `INSERT INTO business_invitations (invitation_id, business_id, operator_key, email, token_hash, expires_at)
       SELECT $1, $2, singleton, $3, $4, $5::timestamptz FROM platform_operator WHERE login = $6
       AND $5::timestamptz > clock_timestamp()`,
      [invitationId, businessId, recipient.email, digest, recipient.expiresAt, operator.login],
    );
    if (result.rowCount !== 1) throw new RangeError('La invitación requiere un vencimiento futuro y un operador válido');
    return Object.freeze({ invitationId, businessId, businessName, ...recipient });
  }

  private async inTransaction<T>(businessId: string, operation: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.connect();
    let discardConnection = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await lockStaffProvisioning(client, businessId);
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discardConnection = true;
      }
      throw error;
    } finally {
      client.release(discardConnection);
    }
  }
}

async function registerBusiness(client: PoolClient, operator: PlatformOperator, businessId: string, name: string) {
  await requireUnclaimedBusiness(client, businessId);
  const result = await client.query(
    `INSERT INTO platform_businesses (business_id, name, operator_key)
     SELECT $1, $2, singleton FROM platform_operator WHERE login = $3
     ON CONFLICT (business_id) DO NOTHING`,
    [businessId, name, operator.login],
  );
  if (result.rowCount !== 1) throw new BusinessAlreadyExistsError();
}

async function linkMembership(
  client: PoolClient, operator: PlatformOperator, businessId: string, role: string,
  accountBusinessId: string, accountStaffId: string,
) {
  const staffId = randomUUID();
  await client.query(
    `INSERT INTO staff_memberships
      (business_id, staff_id, role, active, account_business_id, account_staff_id, linked_by)
     VALUES ($1, $2, $3, true, $4, $5, $6)`,
    [businessId, staffId, role, accountBusinessId, accountStaffId, operator.login],
  );
  return { businessId, staffId, role };
}

async function requireUnclaimedBusiness(client: PoolClient, businessId: string): Promise<void> {
  if (await hasMembership(client, businessId)) throw new BusinessAlreadyExistsError();
}

async function hasMembership(client: PoolClient, businessId: string): Promise<boolean> {
  const result = await client.query(
    'SELECT 1 FROM staff_memberships WHERE business_id = $1 LIMIT 1', [businessId],
  );
  return result.rowCount !== 0;
}

async function revokeCurrent(client: PoolClient, operator: PlatformOperator, businessId: string): Promise<boolean> {
  const result = await client.query(
    `UPDATE business_invitations AS invitation SET revoked_at = clock_timestamp()
     FROM platform_operator AS operator
     WHERE invitation.business_id = $1 AND invitation.revoked_at IS NULL AND invitation.consumed_at IS NULL
       AND invitation.operator_key = operator.singleton AND operator.login = $2`,
    [businessId, operator.login],
  );
  return result.rowCount === 1;
}
