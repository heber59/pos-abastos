import type { Pool } from 'pg';
import { createOpaqueToken, hashToken } from '../../domain/opaque-token';
import { hashNewStaffPassword, matchesStaffPassword, normalizeStaffLogin } from '../staff/staff-password';

export type PlatformOperator = { readonly scope: 'platform'; readonly login: string };
type Credential = { password_hash: Buffer; password_salt: Buffer; revision: string };

export class PostgresPlatformOperator {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async bootstrap(login: string, password: string): Promise<boolean> {
    if ((await this.database.query('SELECT 1 FROM platform_operator')).rows.length > 0) return false;
    const name = normalizeStaffLogin(login);
    const { salt, hash } = await hashNewStaffPassword(password);
    try {
      const result = await this.database.query(
        `INSERT INTO platform_operator (login, password_salt, password_hash)
         VALUES ($1, $2, $3) ON CONFLICT (singleton) DO NOTHING`,
        [name, salt, hash],
      );
      return result.rowCount === 1;
    } finally {
      hash.fill(0);
    }
  }

  async rotate(login: string, password: string): Promise<boolean> {
    const name = normalizeStaffLogin(login);
    const { salt, hash } = await hashNewStaffPassword(password);
    try {
      const result = await this.database.query(
        `WITH rotated AS (
           UPDATE platform_operator SET password_salt = $2, password_hash = $3, revision = revision + 1
           WHERE login = $1 RETURNING singleton
         ), revoked AS (
           UPDATE platform_operator_sessions SET revoked_at = clock_timestamp()
           WHERE operator_key IN (SELECT singleton FROM rotated) AND revoked_at IS NULL
         )
         SELECT singleton FROM rotated`,
        [name, salt, hash],
      );
      return result.rows.length === 1;
    } finally {
      hash.fill(0);
    }
  }

  async signIn(login: string, password: string, expiresAt: Date) {
    let name: string | null;
    try { name = normalizeStaffLogin(login); } catch { name = null; }
    const result = await this.database.query<Credential>(
      'SELECT password_hash, password_salt, revision::text FROM platform_operator WHERE login = $1',
      [name],
    );
    const row = result.rows[0];
    if (!await matchesStaffPassword(password, row ? { hash: row.password_hash, salt: row.password_salt } : null)
      || !row || !Number.isFinite(expiresAt.getTime())) return null;
    const token = 'pl_' + createOpaqueToken();
    const expiration = expiresAt.toISOString();
    const inserted = await this.database.query(
      `INSERT INTO platform_operator_sessions (token_hash, operator_key, operator_revision, expires_at)
       SELECT $1, o.singleton, $3::bigint, $2::timestamptz
       FROM (SELECT singleton FROM platform_operator WHERE revision = $3::bigint FOR SHARE) AS o
       WHERE $2::timestamptz > clock_timestamp()`,
      [hashToken(token), expiration, row.revision],
    );
    return inserted.rowCount === 1 ? { token, expiresAt: expiration } : null;
  }

  async resolve(token: string): Promise<PlatformOperator | null> {
    if (!isPlatformToken(token)) return null;
    const result = await this.database.query<{ login: string }>(
      `SELECT o.login FROM platform_operator AS o
       JOIN platform_operator_sessions AS s ON s.operator_key = o.singleton
       WHERE s.token_hash = $1 AND s.operator_revision = o.revision
         AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()`,
      [hashToken(token)],
    );
    return result.rows[0] ? Object.freeze({ scope: 'platform', login: result.rows[0].login }) : null;
  }

  async revoke(token: string): Promise<boolean> {
    if (!isPlatformToken(token)) return false;
    const result = await this.database.query(
      `UPDATE platform_operator_sessions SET revoked_at = clock_timestamp()
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [hashToken(token)],
    );
    return result.rowCount === 1;
  }
}

function isPlatformToken(value: string): boolean {
  return typeof value === 'string' && /^pl_[A-Za-z0-9_-]{43}$/.test(value) && value.length === 46;
}
