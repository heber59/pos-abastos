import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import type { Purchase, PurchasePayment } from './purchase';

export type StoredPurchase = {
  readonly purchaseId: string;
  readonly registeredAt: string | null;
  readonly purchase: Purchase;
};

type PurchaseRow = {
  purchase_id: string;
  purchase_date: string;
  registered_at: string | null;
  lines: Purchase['lines'];
  total: string;
  paid_amount: string;
  balance: string;
  payment_status: PurchasePayment['status'];
  due_date: string | null;
};

const PURCHASE_COLUMNS = `
  purchase_id, to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date,
  to_char(registered_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS registered_at,
  lines, total::text, paid_amount::text, balance::text, payment_status,
  to_char(due_date, 'YYYY-MM-DD') AS due_date
`;

export class PostgresPurchaseRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async create(businessId: string, purchaseId: string, purchase: Purchase): Promise<StoredPurchase> {
    const { date, lines, total, payment } = purchase;
    const result = await this.database.query<PurchaseRow>(
      `INSERT INTO purchases (
         business_id, purchase_id, purchase_date, lines, total, paid_amount,
         balance, payment_status, due_date
       )
       VALUES ($1, $2, $3::date, $4::jsonb, $5::numeric, $6::numeric, $7::numeric, $8, $9::date)
       RETURNING ${PURCHASE_COLUMNS}`,
      [
        validateId(businessId), validateId(purchaseId), date, JSON.stringify(lines),
        total, payment.paidAmount, payment.balance, payment.status,
        payment.status === 'paid' ? null : payment.dueDate,
      ],
    );
    return restorePurchase(result.rows[0]);
  }

  async findById(businessId: string, purchaseId: string): Promise<StoredPurchase | null> {
    const result = await this.database.query<PurchaseRow>(
      `SELECT ${PURCHASE_COLUMNS}
       FROM purchases
       WHERE business_id = $1 AND purchase_id = $2`,
      [validateId(businessId), validateId(purchaseId)],
    );
    const row = result.rows[0];
    return row ? restorePurchase(row) : null;
  }
}

function restorePurchase(row: PurchaseRow): StoredPurchase {
  const amounts = { paidAmount: row.paid_amount, balance: row.balance };
  let payment: PurchasePayment;
  if (row.payment_status === 'paid') {
    payment = { ...amounts, status: row.payment_status };
  } else {
    if (row.due_date === null) {
      throw new Error('El saldo registrado carece de fecha de vencimiento');
    }
    payment = { ...amounts, status: row.payment_status, dueDate: row.due_date };
  }

  return Object.freeze({
    purchaseId: row.purchase_id,
    registeredAt: row.registered_at,
    purchase: Object.freeze({
      date: row.purchase_date,
      lines: Object.freeze(row.lines.map((line) => Object.freeze({
        lineCost: line.lineCost,
        ...(line.loss && { loss: line.loss }),
        movement: Object.freeze(line.movement),
      }))),
      total: row.total,
      payment: Object.freeze(payment),
    }),
  });
}
