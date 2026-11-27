const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { capturePurchase } = require('../dist/modules/purchases/purchase.js');
const { PostgresPurchaseRepository } = require('../dist/modules/purchases/postgres-purchase-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL mantiene compras exactas, separadas por negocio y de solo inserción', async () => {
  const schema = `purchase_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      await setup.query(await readFile(
        join(__dirname, '../src/database/migrations/003-purchases.sql'),
        'utf8',
      ));
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyPurchases(pool);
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

async function verifyPurchases(pool) {
  const repository = new PostgresPurchaseRepository(pool);
  const business = "Abastos d'Occidente";
  const otherBusiness = 'Abastos Oriente';
  const purchaseId = "entrada'01";
  const first = examplePurchase('9007199254740993.001');
  const second = examplePurchase('90500.5', '40000.1');
  const firstStored = { purchaseId, purchase: first };

  assert.equal(await repository.findById(business, purchaseId), null);
  assert.deepEqual(await repository.create(business, purchaseId, first), firstStored);
  assert.deepEqual(await repository.findById(business, purchaseId), firstStored);
  assert.equal(await repository.findById(otherBusiness, purchaseId), null);

  await assert.rejects(repository.create(business, purchaseId, first), { code: '23505' });
  await assert.rejects(repository.create(business, purchaseId, second), { code: '23505' });
  assert.deepEqual(await repository.findById(business, purchaseId), firstStored);

  const otherStored = await repository.create(otherBusiness, purchaseId, second);
  assert.equal(otherStored.purchase.payment.status, 'partial');
  assert.deepEqual(await repository.findById(otherBusiness, purchaseId), otherStored);
  assert.deepEqual(await repository.findById(business, purchaseId), firstStored);

  const paid = examplePurchase('99.99', '100');
  const paidStored = await repository.create(business, 'pagada', paid);
  assert.deepEqual(paidStored.purchase.payment, { status: 'paid', paidAmount: '100', balance: '0' });
  assert.deepEqual(await repository.findById(business, 'pagada'), paidStored);

  for (const command of [
    'UPDATE purchases SET total = total',
    'DELETE FROM purchases',
    'TRUNCATE TABLE purchases',
  ]) {
    await assert.rejects(pool.query(command), { code: '55000' });
  }
  assert.deepEqual(await repository.findById(business, purchaseId), firstStored);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    try {
      await client.query("SET LOCAL DateStyle TO 'SQL, DMY'");
      const transactional = new PostgresPurchaseRepository(client);
      const stored = await transactional.create(business, 'revertir', first);
      assert.deepEqual(stored.purchase, first);
      assert.deepEqual(await transactional.findById(business, 'revertir'), stored);
    } finally {
      await client.query('ROLLBACK');
    }
  } finally {
    client.release();
  }
  assert.equal(await repository.findById(business, 'revertir'), null);
}

function examplePurchase(lineCost, paidAmount = '0') {
  const product = Product.create('naranja', {
    name: 'Naranja',
    baseUnit: 'g',
    formats: [
      {
        id: 'costal',
        name: 'Costal',
        kind: 'fixed',
        factorToBase: '20000.125000000000000001',
        purchaseEnabled: true,
        saleEnabled: true,
      },
      {
        id: 'variable',
        name: 'Costal pesado',
        kind: 'variable-weight',
        purchaseEnabled: true,
        saleEnabled: false,
      },
    ],
  });
  return capturePurchase({
    date: '2026-11-27',
    lines: [
      { product, formatId: 'costal', quantity: '2', lineCost },
      {
        product, formatId: 'variable', quantity: '1',
        effectiveBaseQuantity: '17125.250000000000001', lineCost: '0.01',
      },
    ],
    paidAmount,
    dueDate: '2026-12-15',
  });
}
