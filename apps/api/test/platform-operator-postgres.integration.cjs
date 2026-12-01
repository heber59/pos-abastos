const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client } = require('pg');
const { PostgresPlatformOperator } = require('../dist/modules/platform/postgres-platform-operator.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('operador y sesiones globales conservan su aislamiento y admiten rotación explícita', async () => {
  const schema = `platform_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  const next = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const name of ['006-staff-memberships.sql', '012-staff-sessions.sql', '015-platform-operator.sql']) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', name), 'utf8'));
      }
      const operator = new PostgresPlatformOperator(setup);
      const password = randomUUID();
      const replacement = randomUUID();
      const expires = new Date(Date.now() + 60000);
      assert.equal(await operator.bootstrap(' OPERADOR ', password), true);
      await next.connect();
      await next.query(`SET search_path TO ${schema}`);
      const reopened = new PostgresPlatformOperator(next);
      assert.equal(await reopened.bootstrap('otro', replacement), false);
      assert.equal(await reopened.signIn('operador', replacement, expires), null);
      assert.equal(await reopened.signIn('otro', replacement, expires), null);
      const session = await operator.signIn('OPERADOR', password, expires);
      assert.deepEqual(await reopened.resolve(session.token), { scope: 'platform', login: 'operador' });
      const hash = createHash('sha256').update(session.token).digest();
      assert.deepEqual((await setup.query('SELECT token_hash FROM platform_operator_sessions')).rows[0].token_hash, hash);
      const stored = await setup.query('SELECT row_to_json(o)::text AS data FROM platform_operator o');
      assert.equal(stored.rows[0].data.includes(password), false);
      await setup.query("INSERT INTO staff_memberships VALUES ('negocio','persona','administrator',true)");
      const staff = new PostgresStaffSessionRepository(setup);
      const tenant = await staff.issue({ staffId: 'persona' }, 'negocio', expires);
      assert.equal(await staff.resolve(session.token), null);
      assert.equal(await reopened.resolve(tenant.token), null);
      assert.equal(await reopened.revoke(session.token), true);
      assert.equal(await reopened.resolve(session.token), null);
      assert.equal(await reopened.signIn('operador', password, new Date(0)), null);
      const beforeRotation = await operator.signIn('operador', password, expires);
      assert.equal(await reopened.rotate('otro', replacement), false);
      assert.equal(await reopened.rotate('operador', replacement), true);
      assert.equal(await reopened.resolve(beforeRotation.token), null);
      assert.equal(await reopened.signIn('operador', password, expires), null);
      assert.ok(await reopened.signIn('operador', replacement, expires));
    } finally {
      await next.end();
      await setup.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await setup.end();
  }
});
