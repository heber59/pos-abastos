const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { StaffAccessController } = require('../dist/modules/staff/staff-access.controller');
const { PostgresStaffCredentials } = require('../dist/modules/staff/postgres-staff-credentials');

test('la delegación protege al principal, al propio actor y a perfiles de mayor alcance', async () => {
  const connectionString = process.env.POS_TEST_DATABASE_URL;
  assert.ok(connectionString, 'Se requiere POS_TEST_DATABASE_URL');
  const schema = 'delegation_' + randomUUID().replaceAll('-', '');
  const client = new Client({ connectionString });
  await client.connect();
  const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
  try {
    await client.query('CREATE SCHEMA ' + schema);
    await client.query('SET search_path TO ' + schema);
    for (const file of ['006-staff-memberships', '012-staff-sessions', '013-staff-credentials',
      '026-seller-permissions', '029-staff-accounts', '045-profile-permissions']) {
      await client.query(await readFile(join(__dirname, '../src/database/migrations', file + '.sql'), 'utf8'));
    }
    const credentials = new PostgresStaffCredentials(pool);
    const controller = new StaffAccessController(pool);
    const password = 'Caja1!' + randomUUID();
    const owner = await credentials.provisionInitialAdministrator('tienda', 'principal', password);
    const actor = await credentials.createSeller(owner, 'delegado', password, ['sales', 'profiles']);
    const greater = await credentials.createSeller(owner, 'supervisor', password, ['sales', 'profiles', 'stock']);
    const legacy = await credentials.createSeller(owner, 'anterior', password);
    const session = await credentials.signIn('tienda', 'principal', password, new Date(Date.now() + 60000));
    const directory = await controller.listSellers('Bearer ' + session.token);
    assert.deepEqual(directory.sellers.find(s => s.staffId === legacy.staffId).permissions.sort(), ['customers', 'sales', 'stock']);
    const { token } = await credentials.signIn('tienda', 'delegado', password, new Date(Date.now() + 60000));
    const auth = 'Bearer ' + token;
    const forbidden = { status: 403 };
    await assert.rejects(controller.createSeller(auth, { login: 'extra', password, permissions: ['stock'] }), forbidden);
    await assert.rejects(controller.createSeller(auth, { login: 'default', password }), forbidden);
    const target = await controller.createSeller(auth, { login: 'nuevo', password, permissions: ['sales'] });
    const { sellers } = await controller.listSellers(auth);
    assert.deepEqual(sellers.map(s => s.staffId), [target.staffId]);
    for (const { staffId } of [actor, owner, greater, legacy]) {
      await assert.rejects(controller.updateSeller(auth, staffId, { permissions: [] }), { status: 404 });
      await assert.rejects(controller.removeSeller(auth, staffId), { status: 404 });
    }
    await assert.rejects(controller.updateSeller(auth, target.staffId, { permissions: ['stock'] }), { status: 404 });
    await controller.updateSeller(auth, target.staffId, { permissions: ['sales', 'profiles'] });
    await controller.removeSeller(auth, target.staffId);
    assert.deepEqual((await controller.listSellers(auth)).sellers, []);
    await pool.query('UPDATE staff_memberships SET seller_permissions = $2 WHERE staff_id = $1', [actor.staffId, ['sales']]);
    await assert.rejects(controller.listSellers(auth), forbidden);
  } finally {
    await pool.end();
    await client.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    await client.end();
  }
});
