const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { setTimeout: pause } = require('node:timers/promises');
const { Client, Pool } = require('pg');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('las sesiones persisten, caducan y quedan revocadas tras desactivar la membresía', async () => {
  const schema = `staff_session_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const file of ['006-staff-memberships.sql', '012-staff-sessions.sql', '026-seller-permissions.sql']) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', file), 'utf8'));
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifySessions(pool);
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

async function verifySessions(pool) {
  const identity = { staffId: 'persona-01' };
  const expire = new Date(Date.now() + 60000);
  await pool.query(
    `INSERT INTO staff_memberships (business_id, staff_id, role, active)
     VALUES ('centro', $1, 'administrator', true), ('norte', $1, 'seller', true),
            ('sur', $1, 'administrator', false)`,
    [identity.staffId],
  );
  const writer = await pool.connect();
  const reader = await pool.connect();
  const issuer = new PostgresStaffSessionRepository(writer);
  const sessions = new PostgresStaffSessionRepository(reader);
  try {
    assert.equal(await issuer.issue(identity, 'sur', expire), null);
    assert.equal(await issuer.issue(identity, 'occidente', expire), null);
    assert.equal(await issuer.issue(identity, 'centro', new Date(Date.now() - 1000)), null);
    assert.equal(await sessions.resolve('a'.repeat(43)), null);
    const center = await issuer.issue(identity, 'centro', expire);
    const north = await issuer.issue(identity, 'norte', expire);
    assert.deepEqual(await sessions.resolve(center.token), {
      businessId: 'centro', staffId: identity.staffId, role: 'administrator',
    });
    assert.deepEqual(await sessions.resolve(north.token), {
      businessId: 'norte', staffId: identity.staffId, role: 'seller',
    });

    const centerHash = createHash('sha256').update(center.token).digest();
    const { rows } = await pool.query(
      'SELECT token_hash, row_to_json(s)::text AS row_json FROM staff_sessions AS s WHERE token_hash = $1',
      [centerHash],
    );
    assert.deepEqual(rows[0].token_hash, centerHash);
    assert.equal(rows[0].row_json.includes(center.token), false);

    await writer.query("UPDATE staff_memberships SET role = 'seller' WHERE business_id = 'centro'");
    assert.equal((await sessions.resolve(center.token)).role, 'seller');
    await writer.query(
      `UPDATE staff_sessions SET issued_at = clock_timestamp() - interval '2 days',
         expires_at = clock_timestamp() - interval '1 day' WHERE token_hash = $1`,
      [centerHash],
    );
    assert.equal(await sessions.resolve(center.token), null);

    assert.equal(await issuer.revoke(north.token), true);
    assert.equal(await issuer.revoke(north.token), false);
    assert.equal(await sessions.resolve(north.token), null);

    const beforeDeactivation = await issuer.issue(identity, 'centro', expire);
    await writer.query('BEGIN');
    try {
      await writer.query("UPDATE staff_memberships SET active = false WHERE business_id = 'centro'");
      const concurrentIssue = sessions.issue(identity, 'centro', expire);
      concurrentIssue.catch(() => {});
      try {
        await waitForBlock(pool, reader.processID, writer.processID);
        await writer.query('COMMIT');
        assert.equal(await concurrentIssue, null);
      } finally {
        await writer.query('ROLLBACK');
        await concurrentIssue.catch(() => {});
      }
    } finally {
      await writer.query("UPDATE staff_memberships SET active = true WHERE business_id = 'centro'");
    }
    assert.equal(await sessions.resolve(beforeDeactivation.token), null);
    const afterReactivation = await sessions.issue(identity, 'centro', expire);
    assert.equal((await issuer.resolve(afterReactivation.token)).role, 'seller');

    await writer.query('BEGIN');
    let deactivation;
    try {
      const issuedFirst = await issuer.issue(identity, 'centro', expire);
      deactivation = reader.query("UPDATE staff_memberships SET active = false WHERE business_id = 'centro'");
      deactivation.catch(() => {});
      await waitForBlock(pool, reader.processID, writer.processID);
      await writer.query('COMMIT');
      await deactivation;
      await writer.query("UPDATE staff_memberships SET active = true WHERE business_id = 'centro'");
      assert.equal(await sessions.resolve(issuedFirst.token), null);
    } finally {
      await writer.query('ROLLBACK');
      await deactivation?.catch(() => {});
    }
  } finally {
    reader.release();
    writer.release();
  }
}

async function waitForBlock(pool, reader, writer) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await pool.query(
      'SELECT $2::integer = ANY(pg_blocking_pids($1)) AS blocked',
      [reader, writer],
    );
    if (result.rows[0].blocked) return;
    await pause(20);
  }
  assert.fail('La operación concurrente debía esperar el bloqueo de membresía');
}
