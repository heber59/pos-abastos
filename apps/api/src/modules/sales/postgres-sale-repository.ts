import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import type { Sale } from './sale';

export type StoredSale = {
  readonly saleId: string;
  readonly registeredAt: string;
  readonly sale: Sale;
};

type SaleRow = {
  sale_id: string;
  customer_id: string | null;
  registered_at: string;
  lines: Sale['lines'];
  payments: Sale['payments'];
  total: string;
  paid_amount: string;
  balance: string;
  settlement_status: Sale['settlement']['status'];
  due_date: string | null;
};

const SALE_COLUMNS = `
  sale_id, customer_id,
  to_char(registered_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS registered_at,
  lines, payments, total::text, paid_amount::text, balance::text, settlement_status,
  to_char(due_date, 'YYYY-MM-DD') AS due_date
`;

export class PostgresSaleRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async recent(businessId: string, after: string | null) {
    const { rows } = await this.database.query<{
      sale_id: string; registered_at: string; total: string; photo_available: boolean;
    }>(
      `SELECT s.sale_id, to_char(net.settled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS registered_at,
              net_total::text AS total,
              EXISTS (
                SELECT 1 FROM sale_transfer_photos AS photo
                WHERE photo.business_id = s.business_id AND photo.sale_id = s.sale_id
                  AND photo.expires_at > statement_timestamp()
              ) AS photo_available
       FROM sales AS s JOIN sale_net_totals AS net USING (business_id, sale_id)
       WHERE s.business_id = $1 AND net.pending = 0 AND ($2::text IS NULL OR (net.settled_at, s.sale_id) < (
         SELECT settled_at, sale_id FROM sale_net_totals WHERE business_id = $1 AND sale_id = $2
       ))
       ORDER BY net.settled_at DESC, s.sale_id DESC
       LIMIT 51`,
      [validateId(businessId), after === null ? null : validateId(after)],
    );
    const sales = rows.slice(0, 50).map(({ sale_id, registered_at, total, photo_available }) => ({
      saleId: sale_id, registeredAt: registered_at, total, photoAvailable: photo_available,
    }));
    return { sales, next: rows.length > 50 ? rows[49].sale_id : null };
  }

  async dailySummary(businessId: string): Promise<{ count: string; total: string }> {
    const { rows } = await this.database.query<{ count: string; total: string }>(
      `WITH day AS (SELECT date_trunc('day', now() AT TIME ZONE 'America/Bogota') AS starts_at)
       SELECT count(*)::text AS count, COALESCE(sum(net_total), 0)::text AS total
       FROM sales JOIN sale_net_totals USING (business_id, sale_id) CROSS JOIN day
       WHERE business_id = $1
         AND settled_at >= (day.starts_at AT TIME ZONE 'America/Bogota')
         AND settled_at < ((day.starts_at + interval '1 day') AT TIME ZONE 'America/Bogota')`,
      [businessId],
    );
    return rows[0];
  }

  async create(businessId: string, saleId: string, sale: Sale): Promise<StoredSale> {
    const stored = await this.insert(businessId, saleId, sale, false);
    if (stored === null) throw new Error('La venta no se registró');
    return stored;
  }

  async createIfAbsent(businessId: string, saleId: string, sale: Sale): Promise<StoredSale | null> {
    return this.insert(businessId, saleId, sale, true);
  }

  private async insert(
    businessId: string, saleId: string, sale: Sale, skipDuplicate: boolean,
  ): Promise<StoredSale | null> {
    const { customerId, lines, payments, total, paidAmount, settlement } = sale;
    const result = await this.database.query<SaleRow>(
      `INSERT INTO sales (
         business_id, sale_id, customer_id, lines, payments,
         total, paid_amount, balance, settlement_status, due_date
       )
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::numeric, $7::numeric, $8::numeric, $9, $10::date)
       ${skipDuplicate ? 'ON CONFLICT (business_id, sale_id) DO NOTHING' : ''}
       RETURNING ${SALE_COLUMNS}`,
      [
        validateId(businessId), validateId(saleId), customerId === null ? null : validateId(customerId),
        JSON.stringify(lines), JSON.stringify(payments), total, paidAmount,
        settlement.balance, settlement.status, settlement.status === 'credit' ? settlement.dueDate : null,
      ],
    );
    const row = result.rows[0];
    return row ? restoreSale(row) : null;
  }

  async findById(businessId: string, saleId: string): Promise<StoredSale | null> {
    const result = await this.database.query<SaleRow>(
      `SELECT ${SALE_COLUMNS} FROM sales WHERE business_id = $1 AND sale_id = $2`,
      [validateId(businessId), validateId(saleId)],
    );
    const row = result.rows[0];
    return row ? restoreSale(row) : null;
  }
}

function restoreSale(row: SaleRow): StoredSale {
  let settlement: Sale['settlement'];
  if (row.settlement_status === 'paid') {
    settlement = { status: 'paid', balance: '0' };
  } else {
    if (row.due_date === null) {
      throw new Error('El saldo de la venta registrada carece de fecha de vencimiento');
    }
    settlement = { status: 'credit', balance: row.balance, dueDate: row.due_date };
  }
  return Object.freeze({
    saleId: row.sale_id,
    registeredAt: row.registered_at,
    sale: Object.freeze({
      customerId: row.customer_id,
      lines: Object.freeze(row.lines.map((line) => Object.freeze({
        ...line, movement: Object.freeze(line.movement),
      }))),
      payments: Object.freeze(row.payments.map((payment) => Object.freeze(payment))),
      total: row.total,
      paidAmount: row.paid_amount,
      settlement: Object.freeze(settlement),
    }),
  });
}
