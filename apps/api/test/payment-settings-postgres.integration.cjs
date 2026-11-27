const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');
const {
  PostgresPaymentSettingsRepository,
} = require('../dist/modules/payments/postgres-payment-settings-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL conserva la configuración y la identidad histórica de cada negocio', async () => {
  const schema = `payment_settings_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      const migration = await readFile(
        join(__dirname, '../src/database/migrations/005-payment-settings.sql'),
        'utf8',
      );
      await setup.query(migration);
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifySettings(new PostgresPaymentSettingsRepository(pool));
        await verifyTransaction(pool);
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

const input = {
  offerSalesReceipt: true,
  methods: [
    { id: 'cash', name: 'Efectivo', requiresReference: false, requiresSupport: false },
    { id: 'transfer', name: 'Transferencia', requiresReference: true, requiresSupport: true },
  ],
  destinations: [
    { id: 'register', methodId: 'cash', name: 'Caja', active: true },
    { id: 'account', methodId: 'transfer', name: 'Destino de prueba', active: true },
  ],
};

async function verifySettings(repository) {
  const businessA = 'abastos-centro';
  const businessB = 'abastos-norte';
  const initial = PaymentSettings.create(input);
  await assert.rejects(repository.create(' ', initial), RangeError);
  assert.equal(await repository.findByBusiness(businessA), null);
  assert.deepEqual(await repository.create(businessA, initial), { settings: initial, revision: 1 });
  await assert.rejects(repository.create(businessA, initial), { code: '23505' });
  assert.equal(await repository.findByBusiness(businessB), null);
  assert.equal(await repository.replace(businessB, initial, 1), null);
  await repository.create(businessB, initial);

  const withoutAccount = PaymentSettings.create({ ...input, destinations: [input.destinations[0]] });
  const reassigned = PaymentSettings.create({
    ...input,
    destinations: [input.destinations[0], { ...input.destinations[1], methodId: 'cash' }],
  });
  assert.equal(await repository.replace(businessA, withoutAccount, 1), null);
  assert.equal(await repository.replace(businessA, reassigned, 1), null);
  assert.deepEqual(await repository.findByBusiness(businessA), { settings: initial, revision: 1 });

  const inactive = initial.inactivateDestination('account');
  const replacement = PaymentSettings.create({
    ...inactive.configuration,
    offerSalesReceipt: false,
    destinations: [
      ...inactive.configuration.destinations,
      { id: 'other-account', methodId: 'transfer', name: 'Otro destino', active: true },
    ],
  });
  assert.deepEqual(await repository.replace(businessA, replacement, 1), {
    settings: replacement, revision: 2,
  });
  assert.equal(await repository.replace(businessA, initial, 1), null);
  const stored = await repository.findByBusiness(businessA);
  assert.deepEqual(stored, { settings: replacement, revision: 2 });
  assert.deepEqual(stored.settings.findDestination('account'), { ...input.destinations[1], active: false });
  assert.throws(() => stored.settings.selectForNewPayment('transfer', 'account'), RangeError);
  assert.equal(stored.settings.selectForNewPayment('transfer', 'other-account').destination.id, 'other-account');

  const alternatives = [true, false].map((offerSalesReceipt) =>
    PaymentSettings.create({ ...replacement.configuration, offerSalesReceipt }),
  );
  const competing = await Promise.all(alternatives.map((settings) =>
    repository.replace(businessA, settings, 2),
  ));
  assert.equal(competing.filter(Boolean).length, 1);
  assert.equal((await repository.findByBusiness(businessA)).revision, 3);
  assert.deepEqual(await repository.findByBusiness(businessB), { settings: initial, revision: 1 });
}

async function verifyTransaction(pool) {
  const client = await pool.connect();
  const business = 'negocio-solo-transaccion';
  try {
    await client.query('BEGIN');
    const transactional = new PostgresPaymentSettingsRepository(client);
    await transactional.create(business, PaymentSettings.create(input));
    assert.equal((await transactional.findByBusiness(business)).revision, 1);
  } finally {
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  }
  const repository = new PostgresPaymentSettingsRepository(pool);
  assert.equal(await repository.findByBusiness(business), null);
}
