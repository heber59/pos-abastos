const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { PostgresProductRepository } = require('../dist/modules/catalog/postgres-product-repository.js');
const { PostgresInventoryRepository } = require('../dist/modules/inventory/postgres-inventory-repository.js');
const { capturePurchase } = require('../dist/modules/purchases/purchase.js');
const { PostgresPurchaseRepository } = require('../dist/modules/purchases/postgres-purchase-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL registra la compra con sus entradas, conserva trazabilidad y calcula existencias', async () => {
  const schema = `inventory_test_${randomUUID().replaceAll('-', '')}`;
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
        await verifyInventory(pool);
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

async function verifyInventory(pool) {
  const catalog = new PostgresProductRepository(pool);
  const inventory = new PostgresInventoryRepository(pool);
  const purchases = new PostgresPurchaseRepository(pool);
  const primary = "Abastos d'Occidente";
  const secondary = 'Abastos Oriente';
  const actor = 'operador-01';
  const product = sampleProduct('naranja', 'g');
  const neighbourProduct = sampleProduct('solo-en-oriente', 'unit').edit({ name: 'Producto de Oriente' });
  await catalog.create(primary, product);
  await catalog.create(secondary, product);
  await catalog.create(secondary, neighbourProduct);

  assert.equal(await inventory.findBalance(primary, neighbourProduct.id), null);
  assert.deepEqual(await inventory.findBalance(primary, product.id), {
    productId: 'naranja', baseUnit: 'g', quantity: '0',
  });

  const purchase = samplePurchase([
    sampleLine(product),
    {
      product, unit: 'kg', quantity: '20.000000000000000000002', lineCost: '12000',
    },
  ]);
  const retries = await Promise.allSettled([
    inventory.receivePurchase(primary, 'compra-01', actor, purchase),
    inventory.receivePurchase(primary, 'compra-01', actor, purchase),
  ]);
  const registered = retries.find(({ status }) => status === 'fulfilled');
  const duplicate = retries.find(({ status }) => status === 'rejected');
  assert.equal(registered?.value.purchaseId, 'compra-01');
  assert.deepEqual(registered?.value.purchase, purchase);
  assert.ok(registered?.value.registeredAt);
  assert.equal(duplicate?.reason.code, '23505');
  assert.deepEqual(await purchases.findById(primary, 'compra-01'), registered.value);
  assert.deepEqual(await inventory.findBalance(primary, product.id), {
    productId: 'naranja', baseUnit: 'g', quantity: '40000.000000000000000003',
  });

  const movements = await pool.query(
    `SELECT purchase_line::text, product_id, base_unit, quantity::text,
            movement_type, movement_date::text, actor_id
     FROM inventory_movements
     WHERE business_id = $1 AND purchase_id = $2
     ORDER BY purchase_line`,
    [primary, 'compra-01'],
  );
  assert.deepEqual(movements.rows, [
    movementTrace('1', '20000.000000000000000001', actor),
    movementTrace('2', '20000.000000000000000002', actor),
  ]);

  await inventory.receivePurchase(secondary, 'compra-01', 'operador-02', samplePurchase([
    sampleLine(product), sampleLine(neighbourProduct),
  ]));
  assert.deepEqual(await inventory.findBalance(secondary, product.id), {
    productId: 'naranja', baseUnit: 'g', quantity: '20000.000000000000000001',
  });
  assert.deepEqual(await inventory.findBalance(secondary, neighbourProduct.id), {
    productId: 'solo-en-oriente', baseUnit: 'unit', quantity: '12',
  });

  const mismatchedProduct = sampleProduct('naranja', 'unit');
  for (const invalidProduct of [neighbourProduct, mismatchedProduct]) {
    const invalidPurchase = samplePurchase([sampleLine(product), sampleLine(invalidProduct)]);
    await assert.rejects(
      inventory.receivePurchase(primary, 'revertir', actor, invalidPurchase),
      { code: '23503' },
    );
    assert.equal(await purchases.findById(primary, 'revertir'), null);
    assert.equal((await inventory.findBalance(primary, product.id)).quantity, '40000.000000000000000003');
  }

  await assert.rejects(catalog.update(primary, mismatchedProduct, 1), { code: '23503' });
  for (const command of [
    'UPDATE inventory_movements SET quantity = quantity',
    'DELETE FROM inventory_movements',
    'TRUNCATE TABLE inventory_movements',
  ]) {
    await assert.rejects(pool.query(command), { code: '55000' });
  }
  await verifyHistory(inventory, primary, secondary, actor, product, neighbourProduct);
}

async function verifyHistory(inventory, primary, secondary, actor, product, neighbourProduct) {
  const laterActor = "operador d'Abastos";
  await inventory.receivePurchase(primary, 'compra-02', laterActor, samplePurchase([sampleLine(product)]));
  await inventory.receivePurchase(primary, 'compra-03', actor, samplePurchase([sampleLine(product)], '2026-11-28'));

  const all = await inventory.listMovements(primary);
  assert.deepEqual(all.map(({ purchaseId, purchaseLine }) => [purchaseId, purchaseLine]), [
    ['compra-03', '1'], ['compra-01', '1'], ['compra-01', '2'], ['compra-02', '1'],
  ]);
  assert.deepEqual(all[2], {
    date: '2026-11-27', actorId: actor, type: 'purchase-entry', productId: product.id,
    baseUnit: 'g', quantity: '20000.000000000000000002', purchaseId: 'compra-01', purchaseLine: '2',
  });
  assert.deepEqual(await inventory.listMovements(primary, { limit: 1 }), [all[0]]);
  assert.deepEqual(await inventory.listMovements(primary, {
    from: '2026-11-27', to: '2026-11-27', productId: product.id,
    actorId: laterActor, type: 'purchase-entry',
  }), [all[3]]);
  assert.deepEqual(await inventory.listMovements(primary, { from: '2026-11-28' }), [all[0]]);
  assert.deepEqual(await inventory.listMovements(primary, { to: '2026-11-26' }), []);
  assert.deepEqual(await inventory.listMovements(primary, { productId: neighbourProduct.id }), []);
  assert.deepEqual(await inventory.listMovements(primary, { actorId: 'operador-02' }), []);
  assert.deepEqual((await inventory.listMovements(secondary)).map(({ productId }) => productId), [
    product.id, neighbourProduct.id,
  ]);
}

function movementTrace(purchaseLine, quantity, actorId) {
  return {
    purchase_line: purchaseLine,
    product_id: 'naranja',
    base_unit: 'g',
    quantity,
    movement_type: 'purchase-entry',
    movement_date: '2026-11-27',
    actor_id: actorId,
  };
}

function sampleProduct(id, baseUnit) {
  const fixed = {
    id: 'caja',
    name: 'Caja',
    kind: 'fixed',
    factorToBase: baseUnit === 'g' ? '20000.000000000000000001' : '12',
    saleEnabled: true,
  };
  const weighed = {
    id: 'pesado',
    name: 'Envase pesado',
    kind: 'variable-weight',
    saleEnabled: false,
  };
  const formats = baseUnit === 'g' ? [fixed, weighed] : [fixed];
  return Product.create(id, { name: 'Producto de prueba', baseUnit, formats });
}

function sampleLine(product) {
  return product.configuration.baseUnit === 'g'
    ? { product, unit: 'kg', quantity: '20.000000000000000000001', lineCost: '10000' }
    : { product, unit: 'unit', quantity: '12', lineCost: '10000' };
}

function samplePurchase(lines, date = '2026-11-27') {
  return capturePurchase({ date, lines, paidAmount: '0', dueDate: '2026-12-15' });
}
