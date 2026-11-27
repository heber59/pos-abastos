const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { Customer } = require('../dist/modules/customers/customer.js');
const { PostgresCustomerRepository } = require('../dist/modules/customers/postgres-customer-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL conserva la ficha y busca por cédula en el negocio autorizado', async () => {
  const schema = `customers_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      const migration = await readFile(
        join(__dirname, '../src/database/migrations/002-customers.sql'),
        'utf8',
      );
      await setup.query(migration);

      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyCustomers(new PostgresCustomerRepository(pool));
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

async function verifyCustomers(repository) {
  const businessA = 'abastos-centro';
  const businessB = 'abastos-norte';
  const customer = Customer.create('ficha-a', {
    name: "Cliente d'Abastos",
    documentNumber: "0012-A'B",
    email: 'contacto@example.test',
    contact: 'Mensaje en la tarde',
  });

  await assert.rejects(repository.create(' ', customer), RangeError);
  assert.equal(await repository.findById(businessA, customer.id), null);
  assert.deepEqual(await repository.create(businessA, customer), customer);
  assert.deepEqual(await repository.findById(businessA, customer.id), customer);
  assert.equal(await repository.findById(businessB, customer.id), null);
  assert.deepEqual(await repository.findByDocumentNumber(businessB, customer.profile.documentNumber), []);
  assert.deepEqual(await repository.findByDocumentNumber(businessA, "12-A'B"), []);

  const sameDocument = Customer.create('ficha-b', {
    name: 'Segunda ficha',
    documentNumber: customer.profile.documentNumber,
  });
  const otherBusinessCustomer = Customer.create(customer.id, {
    name: 'Cliente del otro negocio',
    documentNumber: customer.profile.documentNumber,
  });
  await repository.create(businessA, sameDocument);
  await repository.create(businessB, otherBusinessCustomer);
  assert.deepEqual(await repository.findByDocumentNumber(businessA, customer.profile.documentNumber), [
    customer, sameDocument,
  ]);
  assert.deepEqual(await repository.findById(businessB, customer.id), otherBusinessCustomer);
  assert.deepEqual(await repository.findByDocumentNumber(businessB, customer.profile.documentNumber), [
    otherBusinessCustomer,
  ]);
}
