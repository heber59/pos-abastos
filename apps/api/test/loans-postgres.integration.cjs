require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { LoansController } = require('../dist/modules/loans/loans.controller.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('préstamos y abonos exactos, idempotentes y aislados por negocio', async () => {
  const schema = 'loans_test_' + randomUUID().replaceAll('-', '');
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
    try {
      const migrations = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(migrations)).filter((file) => file.endsWith('.sql')).sort()) {
        await pool.query(await readFile(join(migrations, name), 'utf8'));
      }
      await verifyLoans(pool);
    } finally {
      await pool.end();
      await setup.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await setup.end();
  }
});

async function verifyLoans(pool) {
  const sessions = new PostgresStaffSessionRepository(pool);
  const end = new Date(Date.now() + 60_000);
  async function signIn(businessId, staffId, role) {
    await pool.query('INSERT INTO staff_memberships (business_id, staff_id, role, active) VALUES ($1, $2, $3, true)', [
      businessId, staffId, role,
    ]);
    const { token } = await sessions.issue({ staffId }, businessId, end);
    return 'Bearer ' + token;
  }
  const admin = await signIn('centro', 'admin-centro', 'administrator');
  const seller = await signIn('centro', 'vendedor-centro', 'seller');
  const other = await signIn('norte', 'admin-norte', 'administrator');
  const controller = new LoansController(pool);
  const received = {
    loanId: 'recibido', direction: 'received', counterparty: 'Proveedor de prueba',
    amount: '1000000.25', date: '2020-01-05', dueDate: '2020-01-30', reference: 'Compra de prueba',
  };
  const lent = {
    loanId: 'entregado', direction: 'lent',
    amount: '9007199254740993.01', date: '2020-01-04',
  };
  const repay = (repaymentId, amount, date = '2020-01-06') => controller.repay(admin, received.loanId, { repaymentId, amount, date });

  await assert.rejects(controller.list(undefined), { status: 401 });
  await assert.rejects(controller.list(seller), { status: 403 });
  await assert.rejects(controller.create(seller, received), { status: 403 });
  await assert.rejects(controller.create(admin, { ...received, amount: '0' }), { status: 400 });
  await assert.rejects(controller.create(admin, { ...received, dueDate: '2020-01-04' }), { status: 400 });
  const original = await controller.create(admin, received);
  assert.equal(original.counterparty, received.counterparty);
  assert.deepEqual(await controller.create(admin, received), original);
  await assert.rejects(controller.create(admin, { ...received, amount: '1000000.26' }), { status: 409 });
  const withoutCounterparty = await controller.create(admin, lent);
  assert.equal(withoutCounterparty.amount, lent.amount);
  assert.equal(withoutCounterparty.counterparty, null);
  assert.deepEqual(await controller.create(admin, lent), withoutCounterparty);
  assert.deepEqual(await controller.list(other), { loans: [], next: null });
  await assert.rejects(controller.read(other, received.loanId), { status: 404 });
  await assert.rejects(controller.repay(other, received.loanId, { repaymentId: 'otro', amount: '1', date: '2020-01-06' }), { status: 404 });

  const { loans } = await controller.list(admin);
  assert.deepEqual(loans.map(({ direction, balance, status }) => [direction, balance, status]), [
    ['received', '1000000.25', 'overdue'], ['lent', lent.amount, 'open'],
  ]);
  assert.deepEqual((await controller.list(admin, received.loanId)).loans, [loans[1]]);

  await assert.rejects(repay('antes', '1', '2020-01-04'), { status: 400 });
  const concurrent = await Promise.allSettled([repay('p1', '700000.20'), repay('p2', '700000.20')]);
  const [registered] = concurrent.filter(({ status }) => status === 'fulfilled');
  assert.equal(concurrent.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.equal(concurrent.find(({ status }) => status === 'rejected').reason.getStatus(), 409);
  assert.equal((await controller.read(admin, received.loanId)).balance, '300000.05');
  await repay('final', '300000.05');
  assert.deepEqual(await repay(registered.value.repaymentId, '700000.20'), registered.value);
  await assert.rejects(repay(registered.value.repaymentId, '700000.21'), { status: 409 });
  const paid = await controller.read(admin, received.loanId);
  assert.equal(paid.balance, '0');
  assert.equal(paid.status, 'paid');
  assert.equal(paid.repayments.length, 2);
  assert.equal((await pool.query('SELECT COUNT(*) AS count FROM purchases')).rows[0].count, '0');
  assert.equal((await pool.query('SELECT COUNT(*) AS count FROM sales')).rows[0].count, '0');
  await assert.rejects(pool.query('DELETE FROM business_loans'), { code: '55000' });
}
