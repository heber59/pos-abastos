const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { Product } = require('../dist/modules/catalog/product.js');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');
const { PostgresSaleRepository } = require('../dist/modules/sales/postgres-sale-repository.js');
const { captureSale } = require('../dist/modules/sales/sale.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL guarda ventas exactas e inmutables y exige cliente del mismo negocio', async () => {
  const schema = `sale_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      const directory = join(__dirname, '../src/database/migrations');
      for (const migration of (await readdir(directory)).filter(file => file.endsWith('.sql')).sort()) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', migration), 'utf8'));
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifySales(pool);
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

async function verifySales(pool) {
  await pool.query(`INSERT INTO customers (business_id, customer_id, name, document_number)
    VALUES ('centro', 'cliente-a', 'Cliente A', '0000-A'),
           ('norte', 'cliente-b', 'Cliente B', '0000-B')`);
  const repository = new PostgresSaleRepository(pool);
  const saleId = "venta'01";
  const first = exampleSale('cliente-a', '9007199254740993.001', '40.001');
  const other = exampleSale('cliente-b', '20.001', '20.001');
  assert.equal(await repository.findById('centro', saleId), null);
  await assert.rejects(repository.create('centro', saleId, other), { code: '23503' });
  assert.equal(await repository.findById('centro', saleId), null);

  const { updateProfile, readProfile } = require('../dist/modules/staff/staff-profile');
  const user = { businessId: 'centro', staffId: 'caja' };
  await pool.query("INSERT INTO staff_memberships (business_id,staff_id,role,active) VALUES ('centro','caja','seller',true)");
  await pool.query("INSERT INTO staff_credentials (business_id,staff_id,login,password_salt,password_hash) VALUES ('centro','caja','caja',$1,$2)",
    [Buffer.alloc(16), Buffer.alloc(32)]);
  await updateProfile(pool, user, { name: 'Caja', description: 'Gracias' });
  assert.equal((await readProfile(pool, user)).description, 'Gracias');
  await repository.createIfAbsent('centro', 'con-texto', first, user.staffId);
  await updateProfile(pool, user, { name: 'Caja', description: '' });
  assert.equal((await readProfile(pool, user)).description, null);
  const snapshot = await pool.query("SELECT receipt_description FROM sales WHERE sale_id='con-texto'");
  assert.equal(snapshot.rows[0].receipt_description, 'Gracias');

  const before = await clockEpoch(pool);
  const stored = await repository.create('centro', saleId, first);
  assert.match(stored.registeredAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
  const { rows: [{ within }] } = await pool.query(
    `SELECT extract(epoch FROM $1::timestamptz) BETWEEN $2::numeric
            AND extract(epoch FROM clock_timestamp()) AS within`,
    [stored.registeredAt, before],
  );
  assert.equal(within, true);
  assert.equal(stored.saleId, saleId);
  assert.deepEqual(stored.sale, first);
  assert.equal(stored.sale.settlement.balance, '9007199254740953');
  assert.equal(await repository.findById('norte', saleId), null);
  await assert.rejects(
    repository.create('centro', saleId, exampleSale('cliente-a', '20.001', '20.001')),
    { code: '23505' },
  );
  const otherStored = await repository.create('norte', saleId, other);
  assert.deepEqual(otherStored.sale, other);
  assert.deepEqual(await repository.findById('norte', saleId), otherStored);

  for (const command of ['UPDATE sales SET total = total', 'DELETE FROM sales', 'TRUNCATE sales CASCADE']) {
    await assert.rejects(pool.query(command), { code: '55000' });
  }
  assert.deepEqual(await repository.findById('centro', saleId), stored);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    try {
      await client.query("SET LOCAL DateStyle TO 'SQL, DMY'");
      await client.query("SET LOCAL TIME ZONE INTERVAL '+09:00' HOUR TO MINUTE");
      const transactional = new PostgresSaleRepository(client);
      const newSale = await transactional.create('centro', 'revertir', first);
      assert.match(newSale.registeredAt, /Z$/);
      assert.deepEqual(newSale.sale, first);
      assert.deepEqual(await transactional.findById('centro', saleId), stored);
    } finally {
      await client.query('ROLLBACK');
    }
  } finally {
    client.release();
  }
  assert.equal(await repository.findById('centro', 'revertir'), null);
}

async function clockEpoch(database) {
  const { rows: [{ epoch }] } = await database.query('SELECT extract(epoch FROM clock_timestamp())::text AS epoch');
  return epoch;
}

function exampleSale(customerId, totalPrice, amount) {
  const product = Product.create('naranja', {
    name: 'Naranja',
    baseUnit: 'g',
    formats: [{
      id: 'costal', name: 'Costal', kind: 'fixed', factorToBase: '20000.000000000000000001',
      saleEnabled: true,
    }],
  });
  const settings = PaymentSettings.create({
    offerSalesReceipt: true,
    methods: [{ id: 'medio', name: 'Medio ficticio', requiresReference: true, requiresSupport: true }],
    destinations: [{ id: 'destino', methodId: 'medio', name: 'Destino ficticio', active: true }],
  });
  return captureSale({
    customerId,
    lines: [{ product, formatId: 'costal', quantity: '1', totalPrice }],
    payments: [{ methodId: 'medio', destinationId: 'destino', amount, reference: 'Referencia ficticia', supportId: 'soporte-ficticio' }],
    dueDate: '2026-12-15',
  }, settings);
}
