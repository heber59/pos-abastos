import type { Pool } from 'pg';
import { Customer, normalizeDocumentNumber } from './customer';

type CustomerRow = {
  customer_id: string;
  name: string;
  document_number: string;
  email: string | null;
  contact: string | null;
};

const CUSTOMER_COLUMNS = 'customer_id, name, document_number, email, contact';

export class PostgresCustomerRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async create(businessId: string, customer: Customer): Promise<Customer> {
    const { name, documentNumber, email, contact } = customer.profile;
    const result = await this.database.query<CustomerRow>(
      `INSERT INTO customers (business_id, ${CUSTOMER_COLUMNS})
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${CUSTOMER_COLUMNS}`,
      [requireBusinessId(businessId), customer.id, name, documentNumber, email ?? null, contact ?? null],
    );
    return restoreCustomer(result.rows[0]);
  }

  async findById(businessId: string, customerId: string, { includeArchived = false, lock = false } = {}): Promise<Customer | null> {
    const result = await this.database.query<CustomerRow>(
      `SELECT ${CUSTOMER_COLUMNS} FROM customers
       WHERE business_id = $1 AND customer_id = $2${includeArchived ? '' : ' AND archived_at IS NULL'}
       ${lock ? 'FOR SHARE' : ''}`,
      [requireBusinessId(businessId), customerId],
    );
    const row = result.rows[0];
    return row ? restoreCustomer(row) : null;
  }

  async findByDocumentNumber(businessId: string, documentNumber: string): Promise<Customer[]> {
    const result = await this.database.query<CustomerRow>(
      `SELECT ${CUSTOMER_COLUMNS} FROM customers
       WHERE business_id = $1 AND document_number = $2 AND archived_at IS NULL
       ORDER BY customer_id`,
      [requireBusinessId(businessId), normalizeDocumentNumber(documentNumber)],
    );
    return result.rows.map(restoreCustomer);
  }

  async list(businessId: string, after: string | null, page?: number) {
    const pageSize = 5;
    const result = await this.database.query<CustomerRow & { total?: string }>(
      `SELECT ${CUSTOMER_COLUMNS}${page ? ', count(*) over() AS total' : ''} FROM customers
       WHERE business_id = $1 AND archived_at IS NULL AND ($2::text IS NULL OR customer_id > $2)
       ORDER BY customer_id LIMIT $3 OFFSET $4`,
      [requireBusinessId(businessId), after, pageSize + 1, ((page ?? 1) - 1) * pageSize],
    );
    const rows = result.rows.slice(0, pageSize);
    return {
      customers: rows.map(restoreCustomer),
      ...(page && { pages: Math.ceil(Number(rows[0]?.total ?? 0) / pageSize) }),
      next: result.rows.length > pageSize ? rows[pageSize - 1].customer_id : null,
    };
  }

  async update(businessId: string, customer: Customer): Promise<Customer | null> {
    const { name, documentNumber, email, contact } = customer.profile;
    const { rows } = await this.database.query<CustomerRow>(
      `UPDATE customers SET name = $3, document_number = $4, email = $5, contact = $6
       WHERE business_id = $1 AND customer_id = $2 AND archived_at IS NULL
       RETURNING ${CUSTOMER_COLUMNS}`,
      [requireBusinessId(businessId), customer.id, name, documentNumber, email ?? null, contact ?? null],
    );
    return rows[0] ? restoreCustomer(rows[0]) : null;
  }

  async archive(businessId: string, customerId: string): Promise<boolean> {
    const { rowCount } = await this.database.query(
      `UPDATE customers SET archived_at = COALESCE(archived_at, clock_timestamp()), email = NULL, contact = NULL
       WHERE business_id = $1 AND customer_id = $2`,
      [requireBusinessId(businessId), customerId],
    );
    return Boolean(rowCount);
  }
}

function requireBusinessId(businessId: string): string {
  if (
    typeof businessId !== 'string' ||
    businessId.length === 0 ||
    businessId !== businessId.trim()
  ) {
    throw new RangeError('Se requiere el identificador del negocio');
  }
  return businessId;
}

function restoreCustomer(row: CustomerRow): Customer {
  return Customer.create(row.customer_id, {
    name: row.name,
    documentNumber: row.document_number,
    email: row.email ?? undefined,
    contact: row.contact ?? undefined,
  });
}
