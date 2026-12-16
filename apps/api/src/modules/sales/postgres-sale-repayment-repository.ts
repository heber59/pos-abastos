import type { Pool } from 'pg';
import { readNonNegativeDecimal, readPositiveDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';

export type SaleRepaymentInput = {
  readonly repaymentId: string;
  readonly amount: string;
  readonly methodId: string;
  readonly methodName: string;
  readonly destinationId: string;
  readonly destinationName: string;
};

export type StoredSaleRepayment = SaleRepaymentInput & {
  readonly saleId: string;
  readonly registeredAt: string;
};

const REPAYMENT_COLUMNS = `
  sale_id AS "saleId", repayment_id AS "repaymentId", amount::text,
  method_id AS "methodId", method_name AS "methodName",
  destination_id AS "destinationId", destination_name AS "destinationName",
  to_char(registered_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "registeredAt"
`;

const CREDIT_BALANCE = `
  SELECT pending::text AS balance
  FROM sales JOIN sale_net_totals USING (business_id, sale_id)
  WHERE business_id = $1 AND sale_id = $2 AND settlement_status = 'credit'
`;

export class SaleRepaymentConflictError extends Error {
  constructor() {
    super('El identificador del abono ya corresponde a otra operación');
    this.name = 'SaleRepaymentConflictError';
  }
}

export class PostgresSaleRepaymentRepository {
  constructor(private readonly pool: Pick<Pool, 'query' | 'connect'>) {}

  async findCreditBalance(businessId: string, saleId: string): Promise<string | null> {
    const { rows } = await this.pool.query<{ balance: string }>(
      CREDIT_BALANCE, [validateId(businessId), validateId(saleId)],
    );
    return rows[0] ? writeDecimal(readNonNegativeDecimal(rows[0].balance, 'Saldo pendiente')) : null;
  }

  async register(businessId: string, saleId: string, input: SaleRepaymentInput, actorId?: string): Promise<StoredSaleRepayment> {
    const scope = [validateId(businessId), validateId(saleId)];
    const repaymentId = validateId(input.repaymentId);
    const amount = writeDecimal(readPositiveDecimal(input.amount, 'Monto del abono'));
    const methodId = validateId(input.methodId);
    const methodName = validateId(input.methodName);
    const destinationId = validateId(input.destinationId);
    const destinationName = validateId(input.destinationName);

    const client = await this.pool.connect();
    let discardConnection = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      if (actorId) await client.query("SELECT set_config('pos.actor_id', $1, true)", [actorId]);
      const { rowCount } = await client.query(
        `SELECT sale_id FROM sales
         WHERE business_id = $1 AND sale_id = $2 AND settlement_status = 'credit'
         FOR NO KEY UPDATE`,
        scope,
      );
      if (!rowCount) {
        throw new RangeError('La venta no tiene crédito en el negocio');
      }

      const existingQuery = `
        SELECT ${REPAYMENT_COLUMNS} FROM sale_repayments WHERE business_id = $1 AND repayment_id = $2
      `;
      const key = [businessId, repaymentId];
      const existing = (await client.query<StoredSaleRepayment>(existingQuery, key)).rows[0];
      let stored = existing;
      if (!stored) {
        const { rows: [{ balance }] } = await client.query<{ balance: string }>(CREDIT_BALANCE, scope);
        const { rows: [{ exceeds }] } = await client.query<{ exceeds: boolean }>(
          'SELECT $1::numeric > $2::numeric AS exceeds', [amount, balance],
        );
        if (exceeds) {
          throw new RangeError('El abono supera el saldo pendiente');
        }
        const result = await client.query<StoredSaleRepayment>(
          `INSERT INTO sale_repayments (
             business_id, sale_id, repayment_id, amount, method_id, method_name, destination_id, destination_name
           ) VALUES ($1, $2, $3, $4::numeric, $5, $6, $7, $8)
           ON CONFLICT (business_id, repayment_id) DO NOTHING
           RETURNING ${REPAYMENT_COLUMNS}`,
          [...scope, repaymentId, amount, methodId, methodName, destinationId, destinationName],
        );
        stored = result.rows[0] ?? (await client.query<StoredSaleRepayment>(existingQuery, key)).rows[0];
      }
      if (
        stored.saleId !== saleId || stored.amount !== amount || stored.methodId !== methodId ||
        stored.methodName !== methodName || stored.destinationId !== destinationId ||
        stored.destinationName !== destinationName
      ) {
        throw new SaleRepaymentConflictError();
      }
      await client.query('COMMIT');
      return Object.freeze(stored);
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
