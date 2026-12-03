import type { Pool, PoolClient } from 'pg';
import { validateId } from '../../domain/identifier';
import type { PostgresPlatformOperator } from './postgres-platform-operator';

type AccessEvent =
  | { actorKind: 'platform'; outcome: 'granted' | 'denied' }
  | { actorKind: 'staff'; outcome: 'denied' }
  | { actorKind: 'staff'; outcome: 'granted'; staffId: string; businessId: string };

type StoredAccessEvent = {
  readonly id: string;
  readonly actorKind: AccessEvent['actorKind'];
  readonly staffId: string | null;
  readonly businessId: string | null;
  readonly occurredAt: string;
  readonly action: 'sign-in' | 'confirm';
  readonly resource: 'session' | 'purchase' | 'sale';
  readonly resourceId: string | null;
  readonly outcome: AccessEvent['outcome'] | 'confirmed';
};

export type AccessAuditFilter = {
  readonly businessId?: string;
  readonly before?: string;
  readonly limit?: number;
};

export class AccessAuditDeniedError extends Error {
  constructor() {
    super('Consultar la auditoría requiere una sesión de operador de plataforma');
    this.name = 'AccessAuditDeniedError';
  }
}

export class PostgresAccessAudit {
  constructor(
    private readonly database: Pick<Pool, 'query'>,
    private readonly operatorSessions: Pick<PostgresPlatformOperator, 'resolve'>,
  ) {}

  async read(operatorToken: string, filter: AccessAuditFilter = {}) {
    if ((await this.operatorSessions.resolve(operatorToken))?.scope !== 'platform') {
      throw new AccessAuditDeniedError();
    }
    const businessId = filter.businessId === undefined ? null : validateId(filter.businessId);
    const before = readCursor(filter.before);
    const limit = filter.limit ?? 50;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError('El tamaño de página debe estar entre 1 y 100');
    }
    const { rows } = await this.database.query<StoredAccessEvent>(
      `SELECT event_id::text AS id, actor_kind AS "actorKind", COALESCE(staff_id::text, operation_actor_id) AS "staffId",
              business_id AS "businessId", action, resource, resource_id AS "resourceId", outcome,
              to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "occurredAt"
       FROM access_audit
       WHERE ($1::text IS NULL OR business_id = $1)
         AND ($2::bigint IS NULL OR event_id < $2)
       ORDER BY event_id DESC LIMIT $3`,
      [businessId, before, limit + 1],
    );
    const events = rows.slice(0, limit);
    return { events, nextCursor: rows.length > limit ? events[events.length - 1].id : null };
  }
}

export async function auditSignIn<T>(
  database: Pick<Pool, 'connect'>,
  operation: (client: PoolClient) => Promise<{ session: T; event: AccessEvent }>,
): Promise<T> {
  const client = await database.connect();
  let discardConnection = false;
  try {
    await client.query('BEGIN');
    const { session, event } = await operation(client);
    await client.query(
      `INSERT INTO access_audit (actor_kind, staff_id, business_id, action, resource, outcome)
       VALUES ($1, $2, $3, 'sign-in', 'session', $4)`,
      [
        event.actorKind, 'staffId' in event ? event.staffId : null,
        'businessId' in event ? event.businessId : null, event.outcome,
      ],
    );
    await client.query('COMMIT');
    return session;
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

function readCursor(value: string | undefined): string | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) {
    throw new RangeError('El cursor de auditoría no es válido');
  }
  return value;
}
