const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const {
  BusinessBrandingAccessDeniedError, BusinessBrandingService,
} = require('../dist/modules/business/business-branding-service.js');
const {
  PostgresBusinessBrandingRepository,
} = require('../dist/modules/business/postgres-business-branding-repository.js');
const {
  PostgresStaffMembershipRepository,
} = require('../dist/modules/staff/postgres-staff-membership-repository.js');
const { resolveStaffPrincipal } = require('../dist/modules/staff/staff-principal.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('marca PostgreSQL respeta membresías, aísla negocios y controla revisiones', async () => {
  const schema = `branding_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const file of ['006-staff-memberships.sql', '007-business-branding.sql']) {
        const migration = await readFile(join(__dirname, '../src/database/migrations', file), 'utf8');
        await setup.query(migration);
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyBranding(pool);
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

async function verifyBranding(pool) {
  const memberships = new PostgresStaffMembershipRepository(pool);
  const service = new BusinessBrandingService(new PostgresBusinessBrandingRepository(pool));
  await pool.query(`INSERT INTO staff_memberships (business_id, staff_id, role, active)
    VALUES ('negocio-a', 'personal-a', 'administrator', true),
           ('negocio-b', 'personal-a', 'seller', true),
           ('negocio-b', 'personal-b', 'administrator', true),
           ('negocio-a', 'personal-b', 'seller', false)`);
  const adminA = await resolveStaffPrincipal(memberships, { staffId: 'personal-a' }, 'negocio-a');
  const sellB = await resolveStaffPrincipal(memberships, { staffId: 'personal-a' }, 'negocio-b');
  const adminB = await resolveStaffPrincipal(memberships, { staffId: 'personal-b' }, 'negocio-b');
  const inactive = await resolveStaffPrincipal(memberships, { staffId: 'personal-b' }, 'negocio-a');

  assert.equal(await service.read(adminA), null);
  const initial = await service.create(adminA, { name: 'Abastos A' });
  assert.deepEqual(initial, {
    branding: { name: 'Abastos A', logoReference: null, palette: 'neutral' }, revision: 1,
  });
  assert.equal(await service.read(sellB), null);
  await assert.rejects(service.read(inactive), BusinessBrandingAccessDeniedError);
  const brandB = await service.create(adminB, { name: 'Abastos B', palette: 'startup' });
  assert.deepEqual(await service.read(sellB), brandB);
  await assert.rejects(
    service.replace(sellB, 1, { name: 'No autorizado' }),
    BusinessBrandingAccessDeniedError,
  );

  const edits = await Promise.all([
    service.replace(adminA, 1, {
      name: "Abastos d'Oriente", palette: 'mercado',
    }),
    service.replace(adminA, 1, { name: 'Abastos A nuevo', palette: 'cielo' }),
  ]);
  assert.equal(edits.filter(Boolean).length, 1);
  assert.deepEqual(await service.read(adminA), edits.find(Boolean));
  const updated = await service.replace(adminA, 2, {
    name: 'Abastos A con logo', logoReference: 'mock:logo', palette: 'cielo', businessId: 'negocio-b',
  });
  assert.deepEqual(updated, {
    branding: { name: 'Abastos A con logo', logoReference: 'mock:logo', palette: 'cielo' },
    revision: 3,
  });
  assert.deepEqual(await service.read(adminA), updated);
  assert.deepEqual(await service.read(adminB), brandB);
  assert.equal(await service.replace(adminA, 1, { name: 'Edición obsoleta' }), null);
}
