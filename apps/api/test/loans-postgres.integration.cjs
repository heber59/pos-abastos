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
  const supplier = await controller.addSupplier(admin, { name:'Proveedor de prueba', documentNumber:'P1', email:'p@example.test' });
  await pool.query("INSERT INTO customers (business_id,customer_id,name,document_number) VALUES ('centro','cliente','Cliente','A001')");
  const received = {
    loanId: 'recibido', direction: 'received', partyId: supplier.id,
    amount: '1000000.25', date: '2020-01-05', dueDate: '2020-01-30', reference: 'Compra de prueba',
  };
  const { PostgresSaleRepository } = require('../dist/modules/sales/postgres-sale-repository.js');
  const summary = new PostgresSaleRepository(pool);
  const today = (await pool.query("SELECT (now() AT TIME ZONE 'America/Bogota')::date::text AS day")).rows[0].day;
  const lent = {
    loanId: 'entregado', direction: 'lent', partyId: 'cliente',
    amount: '9007199254740993.01', date: '2020-01-04', dueDate: today,
  };
  const repay = (repaymentId, amount, date = '2020-01-06') => controller.repay(admin, received.loanId, { repaymentId, amount, date });

  await assert.rejects(controller.list(undefined), { status: 401 });
  await assert.rejects(controller.list(seller), { status: 403 });
  await assert.rejects(controller.create(seller, received), { status: 403 });
  await assert.rejects(controller.create(admin, { ...received, amount: '0' }), { status: 400 });
  await assert.rejects(controller.create(admin, { ...received, dueDate: '2020-01-04' }), { status: 400 });
  const original = await controller.create(admin, received);
  assert.equal(original.counterparty, 'Proveedor de prueba · P1');
  await assert.rejects(controller.create(other, received), {status:400});
  await assert.rejects(controller.create(admin, {...lent,partyId:undefined}), {status:400});
  assert.deepEqual(await controller.create(admin, received), original);
  await assert.rejects(controller.create(admin, { ...received, amount: '1000000.26' }), { status: 409 });
  const customerLoan = await controller.create(admin, lent);
  assert.equal(customerLoan.amount, lent.amount);
  assert.equal(customerLoan.counterparty, 'Cliente · A001');
  assert.deepEqual(await controller.create(admin, lent), customerLoan);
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
  const balances = await summary.dailySummary('centro');
  assert.equal(balances.payable, '300000.05');
  assert.equal(balances.receivable, lent.amount);
  assert.equal(balances.paymentsDue, 0);
  assert.equal(balances.collectionsDue, 1);
  assert.equal((await summary.dailySummary('norte')).receivable, '0');
  await repay('final', '300000.05');
  assert.equal((await summary.dailySummary('centro')).payable, '0');
  assert.deepEqual(await repay(registered.value.repaymentId, '700000.20'), registered.value);
  await assert.rejects(repay(registered.value.repaymentId, '700000.21'), { status: 409 });
  const paid = await controller.read(admin, received.loanId);
  assert.equal(paid.balance, '0');
  assert.equal(paid.status, 'paid');
  assert.equal(paid.repayments.length, 2);
  assert.equal((await pool.query('SELECT COUNT(*) AS count FROM purchases')).rows[0].count, '0');
  assert.equal((await pool.query('SELECT COUNT(*) AS count FROM sales')).rows[0].count, '0');
  const { Product } = require('../dist/modules/catalog/product.js');
  const { PostgresProductRepository } = require('../dist/modules/catalog/postgres-product-repository.js');
  await new PostgresProductRepository(pool).create('centro',Product.create('pera',{
    name:'Pera',baseUnit:'g',formats:[{id:'kg',name:'Kilo',kind:'fixed',factorToBase:'1000',saleEnabled:true}]
  }));
  const order = {purchaseId:'pedido-1', supplierId:supplier.id, date:'2026-12-12',dueDate:'2027-01-12',
    received:false,line:{productId:'pera',unit:'kg',quantity:'10',lineCost:'25000'}};
  await assert.rejects(controller.order(other,order),{status:400});
  await controller.order(admin,order);
  await controller.order(admin,order);
  assert.equal((await controller.read(admin,'pedido-1')).received,false);
  await assert.rejects(controller.repay(admin,'pedido-1',{amount:'1',date:order.date,repaymentId:'a'}),{status:409});
  await assert.rejects(controller.receive(admin,'pedido-1',{quantity:'8'}),{status:400});
  await controller.receive(admin,'pedido-1',{quantity:'8',reason:'Faltan dos kilos'});
  assert.equal((await controller.read(admin,'pedido-1')).balance,'20000');
  assert.equal((await controller.read(admin,'pedido-1')).receivedQuantity,'8');
  await controller.repay(admin,'pedido-1',{amount:'5000',date:order.date,repaymentId:'p'});
  await controller.close(admin,'pedido-1',{kind:'loss',reason:'Saldo cancelado'});
  assert.equal((await controller.read(admin,'pedido-1')).balance,'0');
  await controller.order(admin,{...order,purchaseId:'pedido-2'});
  await controller.close(admin,'pedido-2',{kind:'missing',reason:'No llegó'});
  assert.equal((await pool.query('SELECT sum(quantity)::text AS qty FROM inventory_movements')).rows[0].qty,'8000');
  await controller.order(admin,{...order,purchaseId:'pedido-3',received:true});
  assert.equal((await controller.read(admin,'pedido-3')).received,true);
  await assert.rejects(controller.order(admin, { ...order, purchaseId:'pedido-4',
    line: { ...order.line, loss:'9' } }), { status:400 });
  await controller.order(admin, { ...order, purchaseId:'pedido-4' });
  const partial = { quantity:'4', reason:'Entrega incompleta', destination:'donate' };
  for (const loss of ['4', '5']) {
    await assert.rejects(controller.receive(admin,'pedido-4',{ ...partial, loss }), { status:400 });
    assert.equal((await controller.read(admin,'pedido-4')).balance, '25000');
  }
  await controller.receive(admin,'pedido-4',{ ...partial, loss:'1' });
  assert.equal((await controller.read(admin,'pedido-4')).balance, '10000');
  assert.equal((await pool.query("SELECT quantity::text FROM inventory_movements WHERE purchase_id='pedido-4'")).rows[0].quantity, '3000');
  await assert.rejects(pool.query('DELETE FROM business_loans'), { code: '55000' });
}
