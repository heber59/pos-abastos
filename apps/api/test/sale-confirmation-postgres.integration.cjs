const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { PostgresProductRepository } = require('../dist/modules/catalog/postgres-product-repository.js');
const { PostgresInventoryRepository } = require('../dist/modules/inventory/postgres-inventory-repository.js');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');
const { capturePurchase } = require('../dist/modules/purchases/purchase.js');
const { captureSale } = require('../dist/modules/sales/sale.js');
const { PostgresSaleRepository } = require('../dist/modules/sales/postgres-sale-repository.js');
const {
  PostgresSaleConfirmation, InsufficientStockError, SaleConfirmationConflictError,
} = require('../dist/modules/sales/postgres-sale-confirmation.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('confirma venta, cobros y salidas atómicamente y protege el saldo concurrente', async () => {
  const schema = `sale_confirmation_${randomUUID().replaceAll('-', '')}`;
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
        await verifyConfirmation(pool);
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

const centro = 'negocio-centro';
const norte = 'negocio-norte';
const actor = 'operador-01';
const product = Product.create('naranja', {
  name: 'Naranja', baseUnit: 'g',
  formats: [{
    id: 'kg', name: 'Kilogramo', kind: 'fixed', factorToBase: '1000',
    saleEnabled: true,
  }],
});
const settings = PaymentSettings.create({
  offerSalesReceipt: true,
  methods: [
    { id: 'efectivo', name: 'Efectivo', requiresReference: false, requiresSupport: false },
    { id: 'traslado', name: 'Transferencia de prueba', requiresReference: true, requiresSupport: true },
  ],
  destinations: [
    { id: 'caja', methodId: 'efectivo', name: 'Caja de prueba', active: true },
    { id: 'destino', methodId: 'traslado', name: 'Destino de prueba', active: true },
  ],
});
const saleLine = (quantity) => ({ product, formatId: 'kg', quantity, totalPrice: String(Number(quantity) * 1000) });
const cash = (amount) => ({ methodId: 'efectivo', destinationId: 'caja', amount });
const firstSale = captureSale({
  customerId: 'cliente-01', lines: [saleLine('2.5')],
  payments: [
    cash('1500'),
    { methodId: 'traslado', destinationId: 'destino', amount: '1000', reference: 'op-1', supportId: 's-1' },
  ],
}, settings);

async function verifyConfirmation(pool) {
  const catalog = new PostgresProductRepository(pool);
  const inventory = new PostgresInventoryRepository(pool);
  const sales = new PostgresSaleRepository(pool);
  const confirmation = new PostgresSaleConfirmation(pool);
  const sale = (lines, amount, customerId = 'cliente-01') => captureSale({
    customerId, lines, payments: [cash(amount)],
  }, settings);

  await pool.query(`INSERT INTO customers (business_id, customer_id, name, document_number)
    VALUES ($1, 'cliente-01', 'Cliente de prueba', '001'),
           ($2, 'cliente-01', 'Cliente de prueba', '001'),
           ($2, 'solo-norte', 'Cliente de otro negocio', '002')`, [centro, norte]);
  const branch = 'mermas';
  await catalog.create(branch, product);
  const today = (await pool.query("SELECT (now() AT TIME ZONE 'America/Bogota')::date::text AS day")).rows[0].day;
  await inventory.receivePurchase(branch, 'a', actor, capturePurchase({
    date: today, paidAmount: '99900',
    lines: [{ product, unit: 'kg', quantity: '1000', lineCost: '99900', loss: '1', destination: 'donate' }],
  }));
  assert.equal((await inventory.findBalance(branch, product.id)).quantity, '999000');
  await confirmation.confirm(branch, 'primera', actor, sale([saleLine('998')], '998000', null));
  const firstReport = await sales.dailySummary(branch);
  assert.equal(Number(firstReport.profit), 898200);
  assert.equal(firstReport.purchases[0].donated, '1000');
  await inventory.receivePurchase(branch, 'b', actor, capturePurchase({
    date: today, paidAmount: '300',
    lines: [{ product, unit: 'kg', quantity: '1', lineCost: '300' }],
  }));
  await confirmation.confirm(branch, 'segunda', actor, sale([saleLine('1')], '1000', null));
  const secondReport = await sales.dailySummary(branch);
  assert.equal(Number(secondReport.profit), 899000);
  assert.equal(Number(secondReport.sales[0].profit), 898200);
  assert.equal(Number(secondReport.sales[1].cost), 200);

  const purchase = capturePurchase({
    date: '2026-11-28', paidAmount: '10000',
    lines: [{ product, unit: 'kg', quantity: '10', lineCost: '10000' }],
  });
  for (const business of [centro, norte]) {
    await catalog.create(business, product);
    await inventory.receivePurchase(business, 'compra-01', actor, purchase);
  }
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '10000');
  await assert.rejects(
    confirmation.confirm(centro, 'cliente-ajeno', actor, sale([saleLine('1')], '1000', 'solo-norte')),
    { code: '23503' },
  );

  const results = await Promise.all([
    confirmation.confirm(centro, 'venta-01', actor, firstSale),
    confirmation.confirm(centro, 'venta-01', actor, firstSale),
  ]);
  const [confirmed, replay] = results;
  assert.deepEqual(confirmed, replay);
  assert.deepEqual(await sales.findById(centro, 'venta-01'), confirmed);
  assert.deepEqual(confirmed.sale.payments, firstSale.payments);
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '7500');
  assert.equal((await inventory.findBalance(norte, product.id)).quantity, '10000');
  assert.equal(await sales.findById(norte, 'venta-01'), null);
  assert.deepEqual((await pool.query(
    `SELECT sale_line::text, quantity::text, actor_id FROM sale_inventory_movements
     WHERE business_id = $1 AND sale_id = $2`,
    [centro, 'venta-01'],
  )).rows, [{ sale_line: '1', quantity: '2500', actor_id: actor }]);

  await assert.rejects(confirmation.confirm(centro, 'venta-01', 'otro-operador', firstSale), SaleConfirmationConflictError);
  await assert.rejects(
    confirmation.confirm(centro, 'venta-01', actor, sale([saleLine('5')], '5000')),
    SaleConfirmationConflictError,
  );
  await sales.create(centro, 'solo-persistida', firstSale);
  await assert.rejects(
    confirmation.confirm(centro, 'solo-persistida', actor, firstSale),
    SaleConfirmationConflictError,
  );
  await assert.rejects(
    confirmation.confirm(centro, 'stock-insuficiente', actor, sale([saleLine('4'), saleLine('4')], '8000')),
    InsufficientStockError,
  );
  assert.equal(await sales.findById(centro, 'stock-insuficiente'), null);
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '7500');

  const fiveKilos = sale([saleLine('5')], '5000');
  const concurrent = await Promise.allSettled([
    confirmation.confirm(centro, 'venta-02', actor, fiveKilos),
    confirmation.confirm(centro, 'venta-03', actor, fiveKilos),
  ]);
  assert.equal(concurrent.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.ok(concurrent.find(({ status }) => status === 'rejected').reason instanceof InsufficientStockError);
  const rejectedId = concurrent[0].status === 'rejected' ? 'venta-02' : 'venta-03';
  assert.equal(await sales.findById(centro, rejectedId), null);
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '2500');
  await confirmation.confirm(norte, 'venta-01', actor, firstSale);
  await pool.query(`ALTER TABLE access_audit ADD CHECK (resource_id IS DISTINCT FROM 'venta-sin-auditoria')`);
  await assert.rejects(confirmation.confirm(norte, 'venta-sin-auditoria', actor, firstSale), { code: '23514' });
  assert.equal(await sales.findById(norte, 'venta-sin-auditoria'), null);
  const { rows: audit } = await pool.query(`SELECT business_id, operation_actor_id, resource_id, outcome
    FROM access_audit WHERE action = 'confirm' AND resource = 'sale' ORDER BY business_id, resource_id`);
  assert.equal(audit.filter((event) => event.resource_id === 'venta-01').length, 2);
  assert.ok(audit.every((event) => event.operation_actor_id === actor && event.outcome === 'confirmed'));
  assert.ok(audit.every((event) => !['cliente-ajeno', 'stock-insuficiente', 'solo-persistida'].includes(event.resource_id)));
  assert.equal((await inventory.findBalance(norte, product.id)).quantity, '7500');
  await assert.rejects(pool.query('DELETE FROM sale_inventory_movements'), { code: '55000' });
  const { auditedWrite } = require('../dist/database/audited-write.js');
  const { recordReturn, returnHistory } = require('../dist/modules/returns/sale-returns.controller.js');
  const { PostgresSaleRepaymentRepository } = require('../dist/modules/sales/postgres-sale-repayment-repository.js');
  const register = (business, saleId, data) => auditedWrite(pool, { staffId: actor },
    client => recordReturn(client, business, actor, saleId, data));
  const entry = { id: randomUUID(), quantity: '500', line: 1, discount: '350', restock: true,
    replacement: '0', reason: 'Golpe en transporte', loss: '100' };
  // Un kilo a 200 COP y otro devuelto al costo original de 100 COP.
  await register(branch, 'primera', { ...entry, quantity: '1000', id: randomUUID() });
  await confirmation.confirm(branch, 'tercera', actor, sale([saleLine('1')], '1000', null));
  const readCosts = async () => (await sales.dailySummary(branch)).sales.map(row => Number(row.cost));
  assert.deepEqual(await readCosts(), [99700, 200, 150]);
  // Queda un kilo a 150. Cancelar la segunda venta reincorpora otro a 200.
  await pool.query("INSERT INTO sale_cancellations(business_id,sale_id,actor_id,reason) VALUES ($1,'segunda',$2,'Error')",
    [branch, actor]);
  await confirmation.confirm(branch, 'cuarta', actor, sale([saleLine('1')], '1000', null));
  assert.deepEqual(await readCosts(), [99700, 150, 175]);

  const refund = change => register(centro, 'venta-01', { ...entry, ...change });
  await assert.rejects(refund({ reason: '   ' }), /motivo/);
  await assert.rejects(refund({ replacement: '2' }), /descuento/);
  await Promise.all([refund({}), refund({})]);
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '3000');
  assert.equal((await returnHistory(pool, centro, 'venta-01')).total, '2150');
  assert.equal((await returnHistory(pool, norte, 'venta-01')).notes.length, 0);
  await assert.rejects(refund({ loss: '1' }), /otros datos/);
  await assert.rejects(refund({ id: randomUUID(), discount: '2151' }), /descuento/);
  await assert.rejects(refund({ id: randomUUID(), quantity: '2001' }), /cantidad/);
  const replace = { id: randomUUID(), discount: '0', restock: false, replacement: '3001' };
  await assert.rejects(refund(replace), /stock/);
  await refund({ ...replace, replacement: '500' });
  assert.equal((await inventory.findBalance(centro, product.id)).quantity, '2500');
  assert.equal((await returnHistory(pool, centro, 'venta-01')).notes.length, 2);
  assert.equal((await pool.query("SELECT * FROM business_audit WHERE kind = 'devolucion' AND actor_id = $1 AND business_id = $2", [actor, centro])).rowCount, 2);

  const credit = captureSale({ customerId: 'cliente-01', lines: [saleLine('1')],
    payments: [cash('200')], dueDate: '2027-01-01' }, settings);
  await confirmation.confirm(norte, 'credito', actor, credit);
  const repayments = new PostgresSaleRepaymentRepository(pool);
  const payment = { repaymentId: 'abono', methodId: 'efectivo', methodName: 'Efectivo',
    destinationId: 'caja', destinationName: 'Caja', amount: '500' };
  await repayments.register(norte, 'credito', payment);
  const prior = await sales.dailySummary(norte);
  assert.equal(prior.receivable, '300');
  assert.ok(prior.sales.some(order => order.paid === '700' && order.total === '1000'));
  for (const period of ['semana', 'mes']) {
    const report = await sales.dailySummary(norte, period);
    assert.ok(report.sales.some(order => order.paid === '700' && order.total === '1000'));
    assert.equal(report.products.reduce((sum, item) => sum + Number(item.amount), 0), Number(report.total));
  }
  assert.equal(prior.waste, '0');
  assert.equal((await sales.dailySummary(centro)).waste, '200');
  assert.ok(!(await sales.recent(norte, null)).sales.some(s => s.saleId === 'credito'));
  await register(norte, 'credito', entry);
  assert.ok((await sales.recent(norte, null)).sales.some(s => s.saleId === 'credito' && s.total === '650'));
  const after = await sales.dailySummary(norte);
  assert.equal(Number(after.total), Number(prior.total) - 350);
  assert.equal(after.receivable, '0');
  assert.equal(after.waste, '100');
  const adjusted = await returnHistory(pool, norte, 'credito');
  assert.equal(adjusted.notes[0].credit, '300');
  assert.equal(adjusted.notes[0].refund, '50');
  assert.equal(await repayments.findCreditBalance(norte, 'credito'), '0');
  await assert.rejects(repayments.register(norte, 'credito', { ...payment, repaymentId: 'otro' }), /saldo/);
  await confirmation.confirm(norte, 'saldo-perdido', actor, credit);
  await pool.query(`INSERT INTO credit_losses (business_id, sale_id, actor_id, amount, reason)
    VALUES ($1, 'saldo-perdido', $2, 800, 'Incobrable')`, [norte, actor]);
  const closed = await returnHistory(pool, norte, 'saldo-perdido');
  assert.equal(closed.pending, '0');
  assert.equal(closed.total, '200');
  await assert.rejects(register(norte, 'saldo-perdido', { ...entry, id: randomUUID() }), /descuento/);
  assert.equal((await pool.query("SELECT * FROM business_audit WHERE kind = 'prestamo' AND sale_id = 'saldo-perdido'")).rowCount, 1);

  const { cancelSale } = require('../dist/modules/sales/cancel-sale.js');
  const cancel = (id, staffId = actor, role = 'seller') => {
    const user = { businessId: norte, staffId, role };
    return auditedWrite(pool, user, client => cancelSale(client, user, id, { reason: 'Venta duplicada', confirmed: true }));
  };
  await assert.rejects(cancel('credito'), { status: 409 });
  await assert.rejects(cancel('saldo-perdido'), { status: 409 });
  const beforeCancel = await sales.dailySummary(norte);
  const beforeQuantity = (await inventory.findBalance(norte, product.id)).quantity;
  await confirmation.confirm(norte, 'credito-error', actor, credit);
  await assert.rejects(cancel('credito-error', 'otro'), { status: 403 });
  await cancel('credito-error', 'admin', 'administrator');
  assert.equal((await inventory.findBalance(norte, product.id)).quantity, beforeQuantity);
  assert.deepEqual(await sales.dailySummary(norte), beforeCancel);
  assert.equal(await repayments.findCreditBalance(norte, 'credito-error'), '0');
  await assert.rejects(repayments.register(norte, 'credito-error', { ...payment, repaymentId: 'tarde' }), /saldo/);
  await assert.rejects(register(norte, 'credito-error', { ...entry, id: randomUUID() }), /cancelada/);
  await cancel('venta-01');
  const final = await sales.dailySummary(norte);
  assert.equal(Number(final.count), Number(beforeCancel.count) - 1);
  assert.equal(Number(final.total), Number(beforeCancel.total) - 2500);
  assert.equal((await returnHistory(pool, centro, 'venta-01')).total, '2150');

  await confirmation.confirm(norte, 'con-abono', actor, credit);
  await repayments.register(norte, 'con-abono', { ...payment, repaymentId: 'abono-2' });
  await assert.rejects(cancel('con-abono', 'admin', 'administrator'), { status: 409 });
  await confirmation.confirm(norte, 'con-devolucion', actor, credit);
  await register(norte, 'con-devolucion', { ...entry, id: randomUUID() });
  await assert.rejects(cancel('con-devolucion'), { status: 409 });

  // Fecha de origen en el esquema temporal, sin modificar ventas ya registradas.
  await pool.query("ALTER TABLE sales ALTER COLUMN registered_at SET DEFAULT (clock_timestamp() - interval '1 day')");
  await confirmation.confirm(norte, 'ayer', actor, credit);
  await assert.rejects(cancel('ayer'), { status: 403 });
  await cancel('ayer', 'admin', 'administrator');
  await assert.rejects(pool.query('DELETE FROM sale_cancellations'), { code: '55000' });
}
