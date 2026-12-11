const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { setTimeout: pause } = require('node:timers/promises');
const { Client, Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { PostgresProductRepository } = require('../dist/modules/catalog/postgres-product-repository.js');
const { PostgresInventoryRepository } = require('../dist/modules/inventory/postgres-inventory-repository.js');
const { PostgresPurchaseRepository } = require('../dist/modules/purchases/postgres-purchase-repository.js');
const { PostgresStaffMembershipRepository } = require('../dist/modules/staff/postgres-staff-membership-repository.js');
const { resolveStaffPrincipal } = require('../dist/modules/staff/staff-principal.js');
const { PurchaseConfirmationService, PurchaseAccessDeniedError } = require('../dist/modules/purchases/purchase-confirmation-service.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('confirma compras con catálogo y permisos del negocio dentro de la transacción', async () => {
  const schema = `purchase_confirm_test_${randomUUID().replaceAll('-', '')}`;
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

const kilos = {
  id: 'kg', name: 'Kilogramo', kind: 'fixed', factorToBase: '1000',
  purchaseEnabled: true, saleEnabled: true,
};
const purchaseInput = {
  purchaseId: 'compra-01', date: '2026-11-28', paidAmount: '20000',
  lines: [{ productId: 'naranja', formatId: 'kg', quantity: '10', lineCost: '20000' }],
};

function makeProduct(id, format) {
  return Product.create(id, { name: 'Producto pesado', baseUnit: 'g', formats: [format] });
}

async function verifyConfirmation(pool) {
  const central = 'negocio-centro';
  const north = 'negocio-norte';
  const identity = { staffId: 'personal-01' };
  const catalog = new PostgresProductRepository(pool);
  const inventory = new PostgresInventoryRepository(pool);
  const purchases = new PostgresPurchaseRepository(pool);
  const memberships = new PostgresStaffMembershipRepository(pool);
  const service = new PurchaseConfirmationService(inventory);
  await pool.query(
    `INSERT INTO staff_memberships (business_id, staff_id, role, active)
     VALUES ($1, $3, 'administrator', true), ($2, $3, 'seller', true)`,
    [central, north, identity.staffId],
  );
  const admin = await resolveStaffPrincipal(memberships, identity, central);
  const seller = await resolveStaffPrincipal(memberships, identity, north);
  await catalog.create(central, makeProduct('naranja', kilos));
  await catalog.create(north, makeProduct('naranja', { ...kilos, factorToBase: '2' }));
  await catalog.create(north, makeProduct('solo-norte', kilos).edit({ name: 'Producto del Norte' }));

  await assert.rejects(service.confirm(null, purchaseInput), PurchaseAccessDeniedError);
  await assert.rejects(service.confirm(seller, purchaseInput), PurchaseAccessDeniedError);
  const stored = await service.confirm(admin, purchaseInput);
  assert.deepEqual(stored.purchase.lines[0].movement, {
    productId: 'naranja', operation: 'purchase', formatId: 'kg', formatName: 'Kilogramo',
    baseUnit: 'g', quantity: '10', kind: 'fixed', factorToBase: '1000', normalizedQuantity: '10000',
  });
  assert.deepEqual(await purchases.findById(central, purchaseInput.purchaseId), stored);
  assert.deepEqual(await inventory.findBalance(central, 'naranja'), {
    productId: 'naranja', baseUnit: 'g', quantity: '10000',
  });
  assert.equal((await inventory.findBalance(north, 'naranja')).quantity, '0');

  for (const fields of [{ productId: 'solo-norte' }, { formatId: 'inventado' }]) {
    const invalid = { ...purchaseInput, purchaseId: 'invalida' };
    invalid.lines = [...purchaseInput.lines, { ...purchaseInput.lines[0], ...fields }];
    await assert.rejects(service.confirm(admin, invalid), RangeError);
    assert.equal(await purchases.findById(central, invalid.purchaseId), null);
  }
  await assert.rejects(service.confirm(admin, purchaseInput), { code: '23505' });
  assert.deepEqual((await pool.query(`SELECT resource_id, operation_actor_id, outcome
    FROM access_audit WHERE business_id = $1 AND resource = 'purchase'`, [central])).rows,
  [{ resource_id: purchaseInput.purchaseId, operation_actor_id: admin.staffId, outcome: 'confirmed' }]);
  assert.equal((await inventory.findBalance(central, 'naranja')).quantity, '10000');

  await pool.query(`CREATE FUNCTION fail_test_inventory_entry() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'Fallo para probar rollback'; END; $$`);
  await pool.query(`CREATE TRIGGER fail_test_inventory_entry
    BEFORE INSERT ON inventory_movements FOR EACH ROW
    WHEN (NEW.purchase_id = 'revertir') EXECUTE FUNCTION fail_test_inventory_entry()`);
  await assert.rejects(service.confirm(admin, { ...purchaseInput, purchaseId: 'revertir' }), { code: 'P0001' });
  assert.equal(await purchases.findById(central, 'revertir'), null);
  assert.equal((await inventory.findBalance(central, 'naranja')).quantity, '10000');

  await pool.query(`ALTER TABLE access_audit ADD CHECK (resource_id IS DISTINCT FROM 'compra-sin-auditoria')`);
  await assert.rejects(service.confirm(admin, { ...purchaseInput, purchaseId: 'compra-sin-auditoria' }), { code: '23514' });
  assert.equal(await purchases.findById(central, 'compra-sin-auditoria'), null);
  assert.equal((await inventory.findBalance(central, 'naranja')).quantity, '10000');

  await verifyConcurrentCatalogEdit(pool, admin);
  assert.equal((await inventory.findBalance(central, 'naranja')).quantity, '22000');
  assert.deepEqual(await purchases.findById(central, purchaseInput.purchaseId), stored);
}

async function verifyConcurrentCatalogEdit(pool, admin) {
  const writer = await pool.connect();
  const reader = await pool.connect();
  const transaction = new PostgresInventoryRepository({ connect: async () => reader });
  const confirmation = new PurchaseConfirmationService(transaction);
  let pending;
  try {
    await writer.query('BEGIN');
    const catalog = new PostgresProductRepository(writer);
    await catalog.update(admin.businessId, makeProduct('naranja', { ...kilos, factorToBase: '1200' }), 1);
    pending = confirmation.confirm(admin, { ...purchaseInput, purchaseId: 'compra-concurrente' });
    pending.catch(() => {});
    await waitForBlock(pool, reader.processID, writer.processID);
    await writer.query('COMMIT');
    const stored = await pending;
    assert.equal(stored.purchase.lines[0].movement.factorToBase, '1200');
    assert.equal(stored.purchase.lines[0].movement.normalizedQuantity, '12000');
  } finally {
    await writer.query('ROLLBACK');
    writer.release();
    if (pending === undefined) reader.release();
    else await pending.catch(() => {});
  }
}

async function waitForBlock(pool, reader, writer) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await pool.query('SELECT $2::integer = ANY(pg_blocking_pids($1)) AS blocked', [reader, writer]);
    if (result.rows[0].blocked) return;
    await pause(20);
  }
  assert.fail('La confirmación debía esperar a la edición concurrente');
}
