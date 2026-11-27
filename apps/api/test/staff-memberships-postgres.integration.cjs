const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client } = require('pg');
const { CatalogAccessDeniedError, CatalogService } = require('../dist/modules/catalog/catalog-service.js');
const { PostgresStaffMembershipRepository } = require('../dist/modules/staff/postgres-staff-membership-repository.js');
const { resolveStaffPrincipal } = require('../dist/modules/staff/staff-principal.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('PostgreSQL resuelve solo membresías activas y separa negocios y compradores', async () => {
  const schema = `staff_test_${randomUUID().replaceAll('-', '')}`;
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    try {
      await client.query(`SET search_path TO ${schema}`);
      for (const file of ['002-customers.sql', '006-staff-memberships.sql']) {
        await client.query(await readFile(join(__dirname, '../src/database/migrations', file), 'utf8'));
      }
      await verifyMemberships(client);
    } finally {
      await client.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await client.end();
  }
});

async function verifyMemberships(client) {
  const memberships = new PostgresStaffMembershipRepository(client);
  const identity = { staffId: "personal '01" };
  const buyer = { staffId: 'ficha-comprador' };
  const central = "Abastos d'Occidente";
  const north = 'Abastos Norte';
  const inactive = 'Abastos Este';
  const insert = `INSERT INTO staff_memberships (business_id, staff_id, role, active)
                  VALUES ($1, $2, $3, $4)`;
  await client.query(insert, [central, identity.staffId, 'administrator', true]);
  await client.query(insert, [north, identity.staffId, 'seller', true]);
  await client.query(insert, [inactive, identity.staffId, 'administrator', false]);
  await client.query(
    `INSERT INTO customers (business_id, customer_id, name, document_number)
     VALUES ($1, $2, $3, $4)`,
    [central, buyer.staffId, 'Comprador de prueba', '001'],
  );

  const centralPrincipal = await resolveStaffPrincipal(memberships, identity, central);
  const northPrincipal = await resolveStaffPrincipal(memberships, identity, north);
  assert.deepEqual(centralPrincipal, {
    staffId: identity.staffId, businessId: central, role: 'administrator',
  });
  assert.deepEqual(northPrincipal, {
    staffId: identity.staffId, businessId: north, role: 'seller',
  });
  assert.equal(await resolveStaffPrincipal(memberships, identity, inactive), null);
  assert.equal(await resolveStaffPrincipal(memberships, identity, 'otro-negocio'), null);
  assert.equal(await resolveStaffPrincipal(memberships, buyer, central), null);

  const catalog = new CatalogService({
    async findById(businessId, productId) {
      assert.equal(businessId, central);
      assert.equal(productId, 'producto-01');
      return null;
    },
  });
  assert.equal(await catalog.findById(centralPrincipal, 'producto-01'), null);
  await assert.rejects(catalog.findById(northPrincipal, 'producto-01'), CatalogAccessDeniedError);

  await assert.rejects(client.query(insert, [central, identity.staffId, 'seller', true]), { code: '23505' });
  await assert.rejects(client.query(insert, [central, 'otro-personal', 'manager', true]), { code: '23514' });
  await client.query(
    'UPDATE staff_memberships SET active = false WHERE business_id = $1 AND staff_id = $2',
    [central, identity.staffId],
  );
  assert.equal(await resolveStaffPrincipal(memberships, identity, central), null);
}
