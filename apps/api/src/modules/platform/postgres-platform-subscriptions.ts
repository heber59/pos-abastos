import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';

const businesses = `SELECT business_id FROM platform_businesses
                    UNION SELECT business_id FROM staff_memberships`;
export type SubscriptionInput = { monthlyFeeCop: number; expiresOn: string; revision: number };

export function subscriptionInput(input: Record<string, unknown>): SubscriptionInput {
  const { monthlyFeeCop, expiresOn, revision } = input;
  if (typeof monthlyFeeCop !== 'number' || !Number.isInteger(monthlyFeeCop)
    || monthlyFeeCop < 0 || monthlyFeeCop > 1000000000) {
    throw new RangeError('Indica una mensualidad en pesos enteros entre 0 y 1.000.000.000');
  }
  if (typeof expiresOn !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(expiresOn)
    || expiresOn < '2000-01-01' || expiresOn > '9999-12-31') {
    throw new RangeError('Indica una fecha de vencimiento válida');
  }
  const date = new Date(expiresOn + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== expiresOn) {
    throw new RangeError('Indica una fecha de vencimiento válida');
  }
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0 || revision >= 2147483647) {
    throw new RangeError('Revisión inválida');
  }
  return { monthlyFeeCop, expiresOn, revision };
}

export class PostgresPlatformSubscriptions {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async list(after?: string, limit = 20, q = '', status = '') {
    if (after !== undefined) validateId(after);
    if (q.length > 128 || (status && !['active','due','expired','unconfigured'].includes(status))) throw new RangeError('Filtro inválido');
    const { rows } = await this.database.query(
      `WITH businesses AS (${businesses}),
        day AS (SELECT (statement_timestamp() AT TIME ZONE 'America/Bogota')::date AS today),
        subscriptions AS (
          SELECT b.business_id, COALESCE(p.name, brand.name, b.business_id) AS name,
            s.monthly_fee_cop, to_char(s.expires_on, 'YYYY-MM-DD') AS expires_on,
            COALESCE(s.revision, 0) AS revision,
            CASE WHEN s.business_id IS NULL THEN 'unconfigured'
                 WHEN s.expires_on < day.today THEN 'expired'
                 WHEN s.expires_on <= day.today + 7 THEN 'due'
                 ELSE 'active' END AS status
          FROM businesses b CROSS JOIN day
          LEFT JOIN platform_businesses p USING (business_id)
          LEFT JOIN business_branding brand USING (business_id)
          LEFT JOIN platform_subscriptions s USING (business_id)
        ), page AS (
          SELECT * FROM subscriptions WHERE ($1::text IS NULL OR business_id > $1)
          AND ($3 = '' OR strpos(lower(name), lower($3)) > 0 OR strpos(lower(business_id), lower($3)) > 0)
            AND ($4 = '' OR status = $4)
          ORDER BY business_id LIMIT $2
        )
        SELECT (SELECT json_build_object(
          'total', count(*)::int,
          'unconfigured', count(*) FILTER (WHERE status = 'unconfigured')::int,
          'expired', count(*) FILTER (WHERE status = 'expired')::int,
          'due', count(*) FILTER (WHERE status = 'due')::int,
          'active', count(*) FILTER (WHERE status IN ('active','due'))::int,
          'monthlyFeeCop', COALESCE(sum(monthly_fee_cop) FILTER (WHERE status IN ('active','due')),0)::text
        ) FROM subscriptions) AS summary,
        COALESCE((SELECT json_agg(json_build_object(
          'businessId', business_id, 'businessName', name, 'monthlyFeeCop', monthly_fee_cop,
          'expiresOn', expires_on, 'revision', revision, 'status', status
        ) ORDER BY business_id) FROM page), '[]'::json) AS items`,
      [after ?? null, limit + 1, q, status],
    );
    const { summary, items } = rows[0];
    return { summary, items: items.slice(0, limit), nextCursor: items.length > limit ? items[limit - 1].businessId : null };
  }

  async save(id: string, input: SubscriptionInput, operator: string) {
    validateId(id);
    if (id.length > 128) throw new RangeError('Negocio inválido');
    const exists = await this.database.query(`SELECT 1 FROM (${businesses}) b WHERE business_id = $1`, [id]);
    if (!exists.rowCount) return 'missing';
    const values = [id, input.monthlyFeeCop, input.expiresOn, operator];
    const result = input.revision === 0
      ? await this.database.query(
        `INSERT INTO platform_subscriptions (business_id, monthly_fee_cop, expires_on, updated_by)
         VALUES ($1, $2, $3, $4) ON CONFLICT (business_id) DO NOTHING`, values)
      : await this.database.query(
        `UPDATE platform_subscriptions SET monthly_fee_cop = $2, expires_on = $3,
           updated_by = $4, updated_at = statement_timestamp(), revision = revision + 1
         WHERE business_id = $1 AND revision = $5`, [...values, input.revision]);
    return result.rowCount === 1 ? 'saved' : 'conflict';
  }
}
