const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const {
  PostgresSaleRepaymentRepository, SaleRepaymentConflictError,
} = require('../dist/modules/sales/postgres-sale-repayment-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('abonos exactos e idempotentes conservan venta y stock', async () => {
  const schema = `repayment_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      const migrationDir = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(migrationDir)).filter((file) => file.endsWith('.sql')).sort()) {
        await setup.query(await readFile(join(migrationDir, name), 'utf8'));
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyRepayments(pool);
      } finally {
        await pool.end();
      }
    } finally {
      await setup.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await setup.end();
  }
});

async function verifyRepayments(pool) {
  const repository = new PostgresSaleRepaymentRepository(pool);
  await pool.query(`INSERT INTO customers (business_id, customer_id, name, document_number)
    VALUES ('centro', 'cliente-a', 'Cliente Ficticio', '0000'),
           ('norte', 'cliente-a', 'Otro cliente ficticio', '0000');
    INSERT INTO sales (
      business_id, sale_id, customer_id, lines, payments, total, paid_amount,
      balance, settlement_status, due_date
    ) VALUES
      ('centro', 'venta-a', 'cliente-a', '[{}]', '[]', 120.005, 20, 100.005, 'credit', '2026-12-15'),
      ('centro', 'venta-b', 'cliente-a', '[{}]', '[]', 100, 0, 100, 'credit', '2026-12-15'),
      ('centro', 'contado', 'cliente-a', '[{}]', '[]', 100, 100, 0, 'paid', NULL),
      ('norte', 'venta-a', 'cliente-a', '[{}]', '[]', 100, 50, 50, 'credit', '2026-12-15');`);
  const original = (await pool.query('SELECT * FROM sales ORDER BY business_id, sale_id')).rows;
  const stock = (await pool.query('SELECT * FROM inventory_quantities')).rows;
  const repayment = {
    repaymentId: 'abono-a', amount: '10.002', methodId: 'efectivo', methodName: 'Efectivo',
    destinationId: 'caja', destinationName: "Caja d'Abastos",
  };

  assert.equal(await repository.findCreditBalance('centro', 'venta-a'), '100.005');
  assert.equal(await repository.findCreditBalance('centro', 'contado'), null);
  await assert.rejects(repository.register('sur', 'venta-a', repayment), RangeError);
  await assert.rejects(repository.register('centro', 'contado', repayment), RangeError);
  await assert.rejects(repository.register('centro', 'venta-a', { ...repayment, amount: '0' }), RangeError);

  const before = (await pool.query('SELECT extract(epoch FROM clock_timestamp())::text AS now')).rows[0].now;
  const retries = await Promise.all([
    repository.register('centro', 'venta-a', repayment),
    repository.register('centro', 'venta-a', { ...repayment, amount: '10.0020' }),
  ]);
  assert.deepEqual(retries[0], retries[1]);
  assert.deepEqual(retries[0], {
    ...repayment, saleId: 'venta-a', registeredAt: retries[0].registeredAt,
  });
  assert.match(retries[0].registeredAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
  const { rows: [{ within }] } = await pool.query(
    `SELECT extract(epoch FROM $1::timestamptz) BETWEEN $2::numeric
            AND extract(epoch FROM clock_timestamp()) AS within`,
    [retries[0].registeredAt, before],
  );
  assert.equal(within, true);
  assert.equal(await repository.findCreditBalance('centro', 'venta-a'), '90.003');
  await assert.rejects(
    repository.register('centro', 'venta-a', { ...repayment, amount: '10.003' }),
    SaleRepaymentConflictError,
  );
  await assert.rejects(repository.register('centro', 'venta-b', repayment), SaleRepaymentConflictError);
  await repository.register('norte', 'venta-a', repayment);
  assert.equal(await repository.findCreditBalance('norte', 'venta-a'), '39.998');

  const contenders = await Promise.allSettled(['abono-b', 'abono-c'].map((repaymentId) =>
    repository.register('centro', 'venta-a', { ...repayment, repaymentId, amount: '90.003' }),
  ));
  assert.equal(contenders.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.match(contenders.find(({ status }) => status === 'rejected').reason.message, /supera el saldo/);
  assert.equal(await repository.findCreditBalance('centro', 'venta-a'), '0');
  assert.deepEqual(await repository.register('centro', 'venta-a', repayment), retries[0]);

  for (const sql of ['UPDATE sale_repayments SET amount = amount', 'DELETE FROM sale_repayments', 'TRUNCATE sale_repayments']) {
    await assert.rejects(pool.query(sql), { code: '55000' });
  }
  assert.deepEqual((await pool.query('SELECT * FROM sales ORDER BY business_id, sale_id')).rows, original);
  assert.deepEqual((await pool.query('SELECT * FROM inventory_quantities')).rows, stock);
}
