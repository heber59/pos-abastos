import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { PlatformOperator } from './postgres-platform-operator';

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
  constructor(private readonly database: Pick<Pool, 'connect'>) {}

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
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 1347375874))', [businessId]);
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
  const result = await client.query(
    'SELECT 1 FROM staff_memberships WHERE business_id = $1 LIMIT 1', [businessId],
  );
  if (result.rowCount !== 0) throw new BusinessAlreadyExistsError();
}

async function revokeCurrent(client: PoolClient, operator: PlatformOperator, businessId: string): Promise<boolean> {
  const result = await client.query(
    `UPDATE business_invitations AS invitation SET revoked_at = clock_timestamp()
     FROM platform_operator AS operator
     WHERE invitation.business_id = $1 AND invitation.revoked_at IS NULL
       AND invitation.operator_key = operator.singleton AND operator.login = $2`,
    [businessId, operator.login],
  );
  return result.rowCount === 1;
}
