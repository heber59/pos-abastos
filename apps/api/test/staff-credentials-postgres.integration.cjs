const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');
const {
  PostgresStaffCredentials, InitialAdministratorExistsError, StaffProvisioningDeniedError,
} = require('../dist/modules/staff/postgres-staff-credentials.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('aprovisiona y autentica personal aislado, con auditoría y reversión atómicas', async () => {
  const schema = `staff_credentials_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const name of ['006-staff-memberships.sql', '012-staff-sessions.sql', '013-staff-credentials.sql', '026-seller-permissions.sql']) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', name), 'utf8'));
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyStaff(pool);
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

async function verifyStaff(pool) {
  const credentials = new PostgresStaffCredentials(pool);
  const sessions = new PostgresStaffSessionRepository(pool);
  const secret = randomUUID();
  const alternate = randomUUID();
  const sellerPassword = 'Caja1!';
  const expiry = new Date(Date.now() + 60000);
  const attempts = await Promise.allSettled([
    credentials.provisionInitialAdministrator('centro', ' ADMIN.01 ', secret),
    credentials.provisionInitialAdministrator('centro', 'admin.02', secret),
  ]);
  const created = attempts.find(({ status }) => status === 'fulfilled').value;
  assert.ok(attempts.find(({ status }) => status === 'rejected').reason instanceof InitialAdministratorExistsError);
  const other = await credentials.provisionInitialAdministrator('norte', created.login, alternate);
  assert.notEqual(created.staffId, other.staffId);
  await pool.query(await readFile(join(__dirname, '../src/database/migrations/029-staff-accounts.sql'), 'utf8'));
  assert.equal(await credentials.signIn('', created.login, secret, expiry), null);
  await assert.rejects(credentials.provisionInitialAdministrator('sur', created.login.toUpperCase(), alternate),
    { code: '23505' });

  const session = await credentials.signIn('centro', created.login.toUpperCase(), secret, expiry);
  const principal = await sessions.resolve(session.token);
  assert.deepEqual(principal, { businessId: 'centro', staffId: created.staffId, role: 'administrator' });
  for (const [business, login, password] of [
    ['centro', created.login, alternate], ['norte', created.login, secret], ['centro', 'desconocido', secret],
  ]) {
    assert.equal(await credentials.signIn(business, login, password, expiry), null);
  }

  for (const weak of ['Caj1!', 'caja1!', 'Cajaa!', 'Cajaa1']) {
    await assert.rejects(credentials.createSeller(principal, 'mostrador', weak), RangeError);
  }
  const seller = await credentials.createSeller(principal, ' MOSTRADOR ', sellerPassword);
  const sellerSession = await credentials.signIn('centro', 'mostrador', sellerPassword, expiry);
  const sellerPrincipal = await sessions.resolve(sellerSession.token);
  assert.deepEqual(sellerPrincipal, { businessId: 'centro', staffId: seller.staffId, role: 'seller' });
  await assert.rejects(credentials.createSeller(sellerPrincipal, 'otro', secret), StaffProvisioningDeniedError);
  await assert.rejects(credentials.createSeller(principal, 'MOSTRADOR', sellerPassword), { code: '23505' });

  const { rows: stored } = await pool.query(
    'SELECT password_salt, password_hash, row_to_json(s)::text AS data FROM staff_credentials AS s',
  );
  assert.equal(stored.length, 3);
  assert.equal(new Set(stored.map(({ password_salt }) => password_salt.toString('hex'))).size, 3);
  assert.ok(stored.every(({ password_hash, data }) =>
    password_hash.length === 32 && !data.includes(secret) && !data.includes(alternate)));
  const { rows: events } = await pool.query(
    `SELECT staff_id, assigned_role, actor_staff_id, database_operator, registered_at
     FROM staff_creation_events WHERE business_id = $1 ORDER BY assigned_role`,
    ['centro'],
  );
  assert.equal(events.length, 2);
  assert.equal(events[0].database_operator, (await pool.query('SELECT CURRENT_USER AS name')).rows[0].name);
  assert.equal(events[1].actor_staff_id, created.staffId);
  assert.equal(events[1].assigned_role, 'seller');
  assert.equal(events[1].staff_id, seller.staffId);
  assert.ok(events[1].registered_at instanceof Date);
  await assert.rejects(pool.query('DELETE FROM staff_creation_events'), { code: '55000' });

  await pool.query(`CREATE FUNCTION fail_creation_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'Fallo de auditoría de prueba'; END; $$`);
  await pool.query(`CREATE TRIGGER fail_creation_audit BEFORE INSERT ON staff_creation_events
    FOR EACH ROW WHEN (NEW.assigned_role = 'seller') EXECUTE FUNCTION fail_creation_audit()`);
  await assert.rejects(credentials.createSeller(principal, 'revertir', sellerPassword, ['stock']), { code: 'P0001' });
  assert.equal((await pool.query('SELECT COUNT(*)::text AS count FROM staff_memberships')).rows[0].count, '3');
  assert.equal((await pool.query('SELECT COUNT(*)::text AS count FROM staff_credentials')).rows[0].count, '3');
  await pool.query('DROP TRIGGER fail_creation_audit ON staff_creation_events');
  for (const [login, permissions] of [['bodega', ['stock']], ['sinacceso', []]]) {
    await credentials.createSeller(principal, login, sellerPassword, permissions);
    const first = await credentials.signIn('centro', login, sellerPassword, expiry);
    assert.deepEqual((await sessions.resolve(first.token)).permissions, permissions);
  }

  await pool.query('UPDATE staff_memberships SET active = false WHERE business_id = $1 AND staff_id = $2',
    ['centro', created.staffId]);
  await assert.rejects(credentials.createSeller(principal, 'falso', sellerPassword), StaffProvisioningDeniedError);
  assert.equal(await credentials.signIn('centro', created.login, secret, expiry), null);
  assert.equal(await credentials.signIn('', created.login, secret, expiry), null);
  const automatic = await credentials.signIn('', created.login, alternate, expiry);
  assert.deepEqual(await sessions.resolve(automatic.token), {
    businessId: 'norte', staffId: other.staffId, role: 'administrator',
  });
}
