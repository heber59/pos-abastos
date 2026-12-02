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
    purchaseEnabled: true, saleEnabled: true,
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
const saleLine = (quantity) => ({ product, formatId: 'kg', quantity, unitPrice: '1000' });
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
  const purchase = capturePurchase({
    date: '2026-11-28', paidAmount: '10000',
    lines: [{ product, formatId: 'kg', quantity: '10', lineCost: '10000' }],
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
}
