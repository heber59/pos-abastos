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
      const staffId = randomUUID();
      await client.query(
        `INSERT INTO staff_memberships
          (business_id, staff_id, role, active, account_business_id, account_staff_id, linked_by)
         VALUES ($1, $2, $3, true, $4, $5, $6)`,
        [businessId, staffId, role, sourceBusinessId, source.rows[0].staff_id, operator.login],
      );
      return { businessId, staffId, role };
    });
  }

  async list(after?: string, limit = 50) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Límite no válido');
    const { rows } = await this.database.query<{ businessId: string; businessName: string; status: string }>(
      `SELECT b.business_id AS "businessId", b.name AS "businessName",
              CASE WHEN i.consumed_at IS NOT NULL THEN 'accepted'
                   WHEN i.revoked_at IS NOT NULL THEN 'revoked'
                   WHEN i.expires_at <= clock_timestamp() THEN 'expired' ELSE 'pending' END AS status
       FROM platform_businesses b
       JOIN LATERAL (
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
      await requireUnclaimedBusiness(client, businessId);
      const result = await client.query(
        `INSERT INTO platform_businesses (business_id, name, operator_key)
         SELECT $1, $2, singleton FROM platform_operator WHERE login = $3
         ON CONFLICT (business_id) DO NOTHING`,
        [businessId, businessName, operator.login],
      );
      if (result.rowCount !== 1) throw new BusinessAlreadyExistsError();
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
