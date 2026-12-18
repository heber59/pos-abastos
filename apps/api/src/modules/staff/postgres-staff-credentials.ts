import { hasSellerPermission, legacyPermissions, type SellerPermission } from './seller-permissions';
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { validateId } from '../../domain/identifier';
import { PostgresStaffSessionRepository, type IssuedStaffSession } from './postgres-staff-session-repository';
import type { StaffPrincipal } from './staff-principal';
import { hashNewStaffPassword, matchesStaffPassword, normalizeStaffLogin } from './staff-password';

type CredentialRow = {
  business_id: string;
  staff_id: string;
  password_hash: Buffer;
  password_salt: Buffer;
};

type CreatedStaff = StaffPrincipal & { readonly login: string };

export class StaffProvisioningDeniedError extends Error {
  constructor() {
    super('No tienes permiso para crear este perfil');
    this.name = 'StaffProvisioningDeniedError';
  }
}

export class InitialAdministratorExistsError extends Error {
  constructor() {
    super('El negocio ya tiene una credencial administrativa');
    this.name = 'InitialAdministratorExistsError';
  }
}

export class PostgresStaffCredentials {
  constructor(private readonly database: Pick<Pool, 'connect' | 'query'>) {}

  async provisionInitialAdministrator(businessId: string, login: string, password: string): Promise<CreatedStaff> {
    return this.createStaff(validateId(businessId), login, password, null);
  }

  async createSeller(principal: StaffPrincipal | null, login: string, password: string,
    permissions?: SellerPermission[]): Promise<CreatedStaff> {
    if (!principal || !hasSellerPermission(principal, ['profiles'])) throw new StaffProvisioningDeniedError();
    return this.createStaff(validateId(principal.businessId), login, password, validateId(principal.staffId), permissions);
  }

  async signIn(
    businessId: string, login: string, password: string, expiresAt: Date,
    database: Pick<Pool, 'query'> = this.database,
  ): Promise<IssuedStaffSession | null> {
    let credentials: CredentialRow | undefined;
    const candidate = readLoginScope(businessId, login);
    if (candidate !== null) {
      const result = await database.query<CredentialRow>(
        `SELECT DISTINCT ON (c.business_id, c.staff_id)
           m.business_id, m.staff_id, c.password_hash, c.password_salt
         FROM staff_accounts m JOIN staff_credentials c
           ON (c.business_id, c.staff_id) = (m.account_business_id, m.account_staff_id)
         WHERE ($1::text IS NULL OR m.business_id = $1) AND m.login = $2 AND m.active
         ORDER BY c.business_id, c.staff_id, (m.business_id = c.business_id) DESC, m.business_id
         LIMIT 2`,
        candidate,
      );
      // Solo las cuentas históricas independientes pueden compartir un nombre.
      if (result.rows.length === 1) credentials = result.rows[0];
    }
    const digest = credentials
      ? { salt: credentials.password_salt, hash: credentials.password_hash }
      : null;
    if (!await matchesStaffPassword(password, digest) || !credentials) return null;

    return new PostgresStaffSessionRepository(database).issue(
      { staffId: credentials.staff_id }, credentials.business_id, expiresAt,
    );
  }

  private async createStaff(
    businessId: string, login: string, password: string, actorStaffId: string | null,
    permissions?: SellerPermission[],
  ): Promise<CreatedStaff> {
    const normalizedLogin = normalizeStaffLogin(login);
    const { salt, hash } = await hashNewStaffPassword(password, actorStaffId !== null);
    const client = await this.database.connect();
    const role = actorStaffId === null ? 'administrator' : 'seller';
    let discardConnection = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      if (actorStaffId === null) await ensureFirstAdministrator(client, businessId);
      else await requireProvisioning(client, businessId, actorStaffId, permissions ?? legacyPermissions);
      const staffId = await insertStaffCredential(client, businessId, role, normalizedLogin, salt, hash, permissions);
      await client.query(
        `INSERT INTO staff_creation_events (business_id, staff_id, assigned_role, actor_staff_id, database_operator)
         VALUES ($1, $2, $3, $4, CASE WHEN $4::text IS NULL THEN CURRENT_USER::text ELSE NULL END)`,
        [businessId, staffId, role, actorStaffId],
      );
      await client.query('COMMIT');
      return Object.freeze({ businessId, staffId, role, login: normalizedLogin });
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discardConnection = true;
      }
      throw error;
    } finally {
      hash.fill(0);
      client.release(discardConnection);
    }
  }
}

export async function insertStaffCredential(
  client: PoolClient, businessId: string, role: StaffPrincipal['role'], login: string, salt: Buffer, hash: Buffer,
  permissions?: SellerPermission[],
): Promise<string> {
  const staffId = randomUUID();
  await client.query(
    'INSERT INTO staff_memberships (business_id, staff_id, role, active, seller_permissions) VALUES ($1, $2, $3, true, $4)',
    [businessId, staffId, role, permissions ?? null],
  );
  await client.query(
    `INSERT INTO staff_credentials (business_id, staff_id, login, password_salt, password_hash)
     VALUES ($1, $2, $3, $4, $5)`,
    [businessId, staffId, login, salt, hash],
  );
  return staffId;
}

export async function lockStaffProvisioning(client: PoolClient, businessId: string): Promise<void> {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 1347375874))', [businessId]);
}

function readLoginScope(businessId: string, login: string): [string | null, string] | null {
  try {
    return [businessId === '' ? null : validateId(businessId), normalizeStaffLogin(login)];
  } catch {
    return null;
  }
}

async function ensureFirstAdministrator(client: PoolClient, businessId: string): Promise<void> {
  await lockStaffProvisioning(client, businessId);
  const result = await client.query(
    `SELECT 1 FROM staff_creation_events
     WHERE business_id = $1 AND assigned_role = 'administrator'
     UNION ALL
     SELECT 1 FROM staff_memberships
     WHERE business_id = $1 AND role = 'administrator' LIMIT 1`,
    [businessId],
  );
  if (result.rowCount !== 0) throw new InitialAdministratorExistsError();
}

async function requireProvisioning(client: PoolClient, businessId: string, staffId: string, requested: SellerPermission[]): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM staff_memberships
     WHERE business_id = $1 AND staff_id = $2 AND active
       AND (role = 'administrator' OR ('profiles' = ANY(seller_permissions)
         AND $3::text[] <@ seller_permissions))
     FOR SHARE`,
    [businessId, staffId, requested],
  );
  if (result.rowCount !== 1) throw new StaffProvisioningDeniedError();
}
