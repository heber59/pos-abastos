import type { Pool } from 'pg';
import { readDate } from '../../domain/calendar-date';
import { readPositiveDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import type { StaffPrincipal } from '../staff/staff-principal';

type LoanInput = {
  loanId: string; direction: string; partyId: string; amount: string;
  date: string; dueDate?: string; reference?: string;
};
type StoredLoan = Omit<LoanInput, 'partyId' | 'dueDate' | 'reference'> & {
  partyId: string | null; counterparty: string | null; dueDate: string | null; reference: string | null; actorId: string;
};
type LoanSummary = StoredLoan & { balance: string; status: 'open' | 'overdue' | 'paid' };
type RepaymentInput = { repaymentId: string; amount: string; date: string };
type StoredRepayment = RepaymentInput & { actorId: string };

const loanColumns = `coalesce(l.customer_id,l.supplier_id) AS "partyId", l.loan_id AS "loanId", l.direction, l.counterparty, l.amount::text,
  to_char(l.loan_date, 'YYYY-MM-DD') AS date, to_char(l.due_date, 'YYYY-MM-DD') AS "dueDate",
  l.reference, l.actor_id AS "actorId"`;
const balance = 'l.remaining';
const stateColumns = `l.purchase_id AS "purchaseId", l.received, l.product_name AS "productName", l.received_quantity AS "receivedQuantity",
  l.partial_reason AS "partialReason", l.closure_reason AS "closureReason", l.purchase_cancelled AS "purchaseCancelled",
  l.order_line->>'quantity' AS "orderedQuantity", l.order_line->>'unit' AS unit`;
const summaryColumns = `loan.*,
  CASE WHEN loan.balance::numeric = 0 THEN 'paid'
       WHEN loan."dueDate"::date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Bogota')::date THEN 'overdue'
       ELSE 'open' END AS status`;
const repaymentColumns = `repayment_id AS "repaymentId", amount::text,
  to_char(repayment_date, 'YYYY-MM-DD') AS date, actor_id AS "actorId"`;
const pageSize = 50;

export class LoanConflictError extends Error {}

export class LoansRepository {
  constructor(private readonly database: Pick<Pool, 'query' | 'connect'>) {}

  async list(businessId: string, after?: string, direction?: string) {
    const { rows } = await this.database.query<LoanSummary>(
      `SELECT ${summaryColumns} FROM (
         SELECT ${loanColumns}, ${stateColumns}, trim_scale(${balance})::text AS balance
         FROM loan_state AS l
         WHERE l.business_id = $1 AND ($4::text IS NULL OR l.direction=$4) AND ($2::text IS NULL OR (l.loan_date, l.loan_id) < (
           SELECT loan_date, loan_id FROM business_loans WHERE business_id = $1 AND loan_id = $2
         ))
         ORDER BY l.loan_date DESC, l.loan_id DESC LIMIT $3
       ) AS loan ORDER BY loan.date DESC, loan."loanId" DESC`,
      [businessId, after ? loanKey(after) : null, pageSize + 1, direction ?? null],
    );
    return { loans: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].loanId : null };
  }

  async read(businessId: string, loanId: string) {
    const { rows } = await this.database.query<LoanSummary & { repayments: StoredRepayment[] }>(
      `SELECT ${summaryColumns}, COALESCE((
         SELECT jsonb_agg(to_jsonb(repayment) ORDER BY repayment.date DESC, repayment."repaymentId" DESC)
         FROM (
           SELECT ${repaymentColumns} FROM business_loan_repayments
           WHERE business_id = $1 AND loan_id = $2
         ) AS repayment
       ), '[]'::jsonb) AS repayments
       FROM (
         SELECT ${loanColumns}, ${stateColumns}, trim_scale(${balance})::text AS balance
         FROM loan_state AS l WHERE l.business_id = $1 AND l.loan_id = $2
       ) AS loan`,
      [businessId, loanKey(loanId)],
    );
    return rows[0] ?? null;
  }

  async create({ businessId, staffId }: StaffPrincipal, input: LoanInput) {
    const loanId = loanKey(input.loanId);
    const { direction } = input;
    if (direction !== 'lent' && direction !== 'received') throw new RangeError('Selecciona el tipo de préstamo');
    const partyId = loanKey(input.partyId);
    const { rows: [party] } = await this.database.query(direction === 'lent'
      ? 'SELECT name,document_number FROM customers WHERE business_id=$1 AND customer_id=$2 AND archived_at IS NULL'
      : 'SELECT name,document_number FROM suppliers WHERE business_id=$1 AND supplier_id=$2',[businessId,partyId]);
    if (!party) throw new RangeError('Selecciona una ficha del negocio');
    const counterparty = party.name + ' · ' + party.document_number;
    const amount = readAmount(input.amount, 'Monto del préstamo');
    const date = readDate(input.date, 'Fecha del préstamo');
    const dueDate = input.dueDate ? readDate(input.dueDate, 'Vencimiento') : null;
    if (dueDate && dueDate < date) throw new RangeError('El vencimiento no puede ser anterior al préstamo');
    const reference = input.reference?.trim() || null;
    if (reference && [...reference].length > 240) throw new RangeError('La referencia debe tener hasta 240 caracteres');

    const { rows } = await this.database.query<StoredLoan>(
      `INSERT INTO business_loans AS l
       (business_id, loan_id, actor_id, direction, counterparty, amount, loan_date, due_date, reference, customer_id, supplier_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (business_id, loan_id) DO NOTHING RETURNING ${loanColumns}`,
      [businessId, loanId, staffId, direction, counterparty, amount, date, dueDate, reference, direction === 'lent' ? partyId : null, direction === 'received' ? partyId : null],
    );
    if (rows[0]) return rows[0];
    const existing = (await this.database.query<StoredLoan>(
      `SELECT ${loanColumns} FROM loan_state AS l WHERE business_id = $1 AND loan_id = $2`, [businessId, loanId],
    )).rows[0];
    if (!existing || existing.actorId !== staffId || existing.direction !== direction || existing.partyId !== partyId
      || existing.amount !== amount || existing.date !== date || existing.dueDate !== dueDate
      || existing.reference !== reference) throw new LoanConflictError('La clave del préstamo ya se usó con otros datos');
    return existing;
  }

  async repay({ businessId, staffId }: StaffPrincipal, id: string, input: RepaymentInput) {
    const loanId = loanKey(id);
    const repaymentId = loanKey(input.repaymentId);
    const amount = readAmount(input.amount, 'Monto del abono');
    const date = readDate(input.date, 'Fecha del abono');
    const key = [businessId, loanId, repaymentId];
    const client = await this.database.connect();
    let discard = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [businessId, 'loan:' + loanId]);
      const { rows: [loan] } = await client.query<{ date: string; exceeds: boolean; waiting: boolean }>(
        `SELECT to_char(l.loan_date, 'YYYY-MM-DD') AS date, $3::numeric > (${balance}) AS exceeds, (l.purchase_id IS NOT NULL AND NOT l.received) AS waiting
         FROM loan_state AS l WHERE l.business_id = $1 AND l.loan_id = $2`,
        [businessId, loanId, amount],
      );
      if (!loan) {
        await client.query('COMMIT');
        return null;
      }
      let stored = (await client.query<StoredRepayment>(
        `SELECT ${repaymentColumns} FROM business_loan_repayments
         WHERE business_id = $1 AND loan_id = $2 AND repayment_id = $3`, key,
      )).rows[0];
      if (stored && (stored.amount !== amount || stored.date !== date || stored.actorId !== staffId)) {
        throw new LoanConflictError('La clave del abono ya se usó con otros datos');
      }
      if (!stored) {
        if (loan.waiting) throw new LoanConflictError('Registra primero la recepción');
        if (date < loan.date) throw new RangeError('El abono no puede ser anterior al préstamo');
        if (loan.exceeds) throw new LoanConflictError('El abono supera el saldo pendiente');
        stored = (await client.query<StoredRepayment>(
          `INSERT INTO business_loan_repayments (business_id, loan_id, repayment_id, actor_id, amount, repayment_date)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${repaymentColumns}`, [...key, staffId, amount, date],
        )).rows[0];
      }
      await client.query('COMMIT');
      return stored;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }
}

function readAmount(input: string, field: string) {
  const value = writeDecimal(readPositiveDecimal(input, field));
  // Límites idénticos a los de persistencia y visualización sin redondeo.
  if (!/^\d{1,18}(?:\.\d{1,12})?$/.test(value)) {
    throw new RangeError(`${field} admite hasta 18 enteros y 12 decimales`);
  }
  return value;
}

function loanKey(value: string) {
  if (value.length > 128) throw new RangeError('La clave admite hasta 128 caracteres');
  return validateId(value);
}
