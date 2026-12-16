require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');
const { captureSale } = require('../dist/modules/sales/sale.js');
const { PostgresSaleConfirmation, InsufficientStockError } = require('../dist/modules/sales/postgres-sale-confirmation.js');
const { StockTransfersController } = require('../dist/modules/transfers/stock-transfers.controller.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

test('traslado entre administraciones vinculadas respeta stock, reintentos e historial sin cobro', async () => {
  const connectionString = process.env.POS_TEST_DATABASE_URL;
  assert.ok(connectionString, 'Indica una base descartable');
  const schema = 'transfer_test_' + randomUUID().replaceAll('-', '');
  const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
  try {
    await pool.query('CREATE SCHEMA ' + schema);
    try {
      const dir = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(dir)).filter(file => file.endsWith('.sql')).sort()) {
        await pool.query(await readFile(join(dir, name), 'utf8'));
      }
      await checkTransfers(pool);
    } finally {
      await pool.query('DROP SCHEMA ' + schema + ' CASCADE');
    }
  } finally {
    await pool.end();
  }
});

async function checkTransfers(pool) {
  await pool.query(`
    INSERT INTO staff_memberships (business_id, staff_id, role, active) VALUES ('a','ana','administrator',true);
    INSERT INTO staff_credentials (business_id, staff_id, login, password_salt, password_hash)
      VALUES ('a','ana','ana',decode(repeat('ab',16),'hex'),decode(repeat('ab',32),'hex'));
    INSERT INTO staff_memberships (business_id, staff_id, role, active, account_business_id, account_staff_id, linked_by)
      VALUES ('b','ana2','administrator',true,'a','ana','operador'),
             ('c','ana3','seller',true,'a','ana','operador');
    INSERT INTO catalog_products (business_id, product_id, name, base_unit, formats)
      VALUES ('a','p','Pera','g','[]'),('b','p2','Pera','g','[]'),('b','m','Mango','g','[]');
    INSERT INTO manual_stock_movements (business_id, operation_id, entry_id, actor_id, revision,
      product_id, product_name, format_id, format_name, base_unit, factor, quantity, delta)
      VALUES ('a','e','e','ana',1,'p','Pera','kg','Kilogramo','g',1000,3,3000);
  `);
  const sessions = new PostgresStaffSessionRepository(pool);
  const auth = async (business, staffId) =>
    'Bearer ' + (await sessions.issue({ staffId }, business, new Date(Date.now() + 60000))).token;
  const token = await auth('a', 'ana');
  const service = new StockTransfersController(pool);
  const data = { source: 'a', product: 'p', destination: 'b', targetProduct: 'p2',
    transferId: randomUUID(), quantity: '2', unit: 'kg' };
  const balances = async () => (await service.list(token)).businesses.map(b =>
    [b.id, b.products.find(p => p.name === 'Pera').quantity]);
  assert.equal((await service.list(token)).businesses.find(b => b.id === 'b').products.length, 0);
  await assert.rejects(service.create(token, data), { status: 403 });
  await assert.rejects(service.link(token, { source: 'a', destination: 'c' }), { status: 403 });
  const pair = { source: 'a', destination: 'b' };
  assert.equal((await service.available(token)).enabled, false);
  await Promise.all([service.link(token, pair), service.link(token, pair)]);
  assert.equal((await service.available(token)).enabled, true);
  const shop = await auth('b', 'ana2');
  await assert.rejects(service.link(shop, { source: 'b', destination: 'a' }), { status: 409 });
  await assert.rejects(service.create(shop, { ...data, source: 'b', destination: 'a' }), { status: 403 });
  assert.deepEqual(await balances(), [['a', '3000'], ['b', '0']]);
  await assert.rejects(service.list(await auth('c', 'ana3')), { status: 403 });
  await assert.rejects(service.create(token, { ...data, destination: 'c' }), { status: 403 });
  await assert.rejects(service.create(token, { ...data, targetProduct: 'm' }), { status: 409 });
  await Promise.all([service.create(token, data), service.create(token, data)]);
  await assert.rejects(service.create(token, { ...data, quantity: '1' }), { status: 409 });
  await assert.rejects(service.create(token, { ...data, transferId: randomUUID() }), { status: 409 });
  assert.deepEqual(await balances(), [['a', '1000'], ['b', '2000']]);
  const history = await pool.query('SELECT actor_id FROM business_audit WHERE entity_id = $1 ORDER BY business_id', [data.transferId]);
  assert.deepEqual(history.rows, [{ actor_id: 'ana' }, { actor_id: 'ana2' }]);
  assert.equal((await pool.query('SELECT * FROM sales')).rowCount, 0);
  await pool.query("INSERT INTO customers (business_id,customer_id,name,document_number) VALUES ('a','c','Cliente','123')");
  const product = Product.create('p', { name: 'Pera', baseUnit: 'g', formats: [
    { id: 'kg', name: 'Kilogramo', kind: 'fixed', factorToBase: '1000', saleEnabled: true },
  ] });
  const sale = captureSale({
    customerId: 'c', lines: [{ product, formatId: 'kg', quantity: '2', totalPrice: '1000' }],
    payments: [{ methodId: 'cash', destinationId: 'box', amount: '1000' }],
  }, PaymentSettings.create({
    offerSalesReceipt: true,
    methods: [{ id: 'cash', name: 'Efectivo', requiresReference: false, requiresSupport: false }],
    destinations: [{ id: 'box', methodId: 'cash', name: 'Caja', active: true }],
  }));
  await assert.rejects(new PostgresSaleConfirmation(pool).confirm('a', 'venta', 'ana', sale), InsufficientStockError);
  assert.deepEqual(await balances(), [['a', '1000'], ['b', '2000']]);
  await pool.query("UPDATE staff_memberships SET active = false WHERE business_id = 'b'");
  await assert.rejects(service.create(token, data), { status: 403 });
}
