const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const {
  BusinessInvitationService, InvitationAuthorizationError, InvitationDeliveryError,
} = require('../dist/modules/platform/business-invitation-service.js');
const { BusinessAlreadyExistsError, PostgresBusinessInvitations } =
  require('../dist/modules/platform/postgres-business-invitations.js');
const { PostgresPlatformOperator } = require('../dist/modules/platform/postgres-platform-operator.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('el operador registra negocios e invalida invitaciones de forma transaccional', async () => {
  const schema = `invitation_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const file of [
        '006-staff-memberships.sql', '012-staff-sessions.sql',
        '015-platform-operator.sql', '016-business-invitations.sql',
      ]) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', file), 'utf8'));
      }
      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        await verifyInvitations(pool);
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

async function verifyInvitations(pool) {
  const operator = new PostgresPlatformOperator(pool);
  const password = randomUUID();
  const expiresAt = new Date(Date.now() + 600_000);
  assert.equal(await operator.bootstrap('operador', password), true);
  const { token } = await operator.signIn('operador', password, expiresAt);
  await pool.query("INSERT INTO staff_memberships VALUES ('legado','persona','administrator',true)");
  const staff = await new PostgresStaffSessionRepository(pool).issue({ staffId: 'persona' }, 'legado', expiresAt);

  const sent = [];
  let failNext = false;
  const delivery = {
    async deliver(message) {
      if (failNext) {
        failNext = false;
        throw new Error(message.invitationUrl);
      }
      sent.push(message);
    },
  };
  const repository = new PostgresBusinessInvitations(pool);
  const service = new BusinessInvitationService(operator, repository, delivery, 'https://pos.example.test');
  assert.throws(() => new BusinessInvitationService(operator, repository, delivery, 'http://example.test'), RangeError);
  assert.doesNotThrow(() => new BusinessInvitationService(operator, repository, delivery, 'http://127.0.0.1:3000'));
  const input = { businessId: 'nuevo', businessName: 'Abastos Ficticio', email: 'admin@example.test', expiresAt };

  await assert.rejects(service.invite(staff.token, input), InvitationAuthorizationError);
  await assert.rejects(service.resend(staff.token, 'nuevo', input.email, expiresAt), InvitationAuthorizationError);
  await assert.rejects(service.revoke(staff.token, 'nuevo'), InvitationAuthorizationError);
  await assert.rejects(service.invite(token, { ...input, businessId: 'legado' }), BusinessAlreadyExistsError);
  await assert.rejects(service.invite(token, { ...input, expiresAt: new Date(0) }), RangeError);
  assert.equal((await pool.query('SELECT * FROM platform_businesses')).rowCount, 0);

  const invitation = await service.invite(token, input);
  assert.deepEqual(invitation, {
    invitationId: invitation.invitationId, businessId: input.businessId,
    businessName: input.businessName, email: input.email, expiresAt: expiresAt.toISOString(),
  });
  assert.equal(sent.length, 1);
  const url = new URL(sent[0].invitationUrl);
  assert.equal(url.origin + url.pathname, 'https://pos.example.test/invitacion');
  assert.equal(url.search, '');
  const secret = new URLSearchParams(url.hash.slice(1)).get('token');
  assert.match(secret, /^[A-Za-z0-9_-]{43}$/);
  const before = await pool.query('SELECT token_hash, row_to_json(i)::text AS row FROM business_invitations AS i');
  assert.deepEqual(before.rows[0].token_hash, createHash('sha256').update(secret).digest());
  assert.equal(before.rows[0].row.includes(secret), false);
  assert.equal((await pool.query('SELECT * FROM staff_memberships WHERE business_id = $1', ['nuevo'])).rowCount, 0);
  await assert.rejects(service.invite(token, input), BusinessAlreadyExistsError);
  await assert.rejects(service.resend(token, 'nuevo', input.email, new Date(0)), RangeError);
  const status = await pool.query('SELECT revoked_at FROM business_invitations WHERE invitation_id = $1', [invitation.invitationId]);
  assert.equal(status.rows[0].revoked_at, null);

  failNext = true;
  await assert.rejects(service.resend(token, 'nuevo', input.email, expiresAt), (error) => {
    assert.ok(error instanceof InvitationDeliveryError);
    assert.match(error.message, /reenviar/);
    assert.equal(error.cause, undefined);
    assert.ok(error.invitationId);
    return true;
  });
  const second = await service.resend(token, 'nuevo', input.email, expiresAt);
  assert.notEqual(second.invitationId, invitation.invitationId);
  assert.notEqual(sent[1].invitationUrl, sent[0].invitationUrl);
  const latest = await pool.query('SELECT invitation_id, revoked_at FROM business_invitations');
  assert.equal(latest.rowCount, 3);
  assert.deepEqual(latest.rows.filter((row) => row.revoked_at === null).map((row) => row.invitation_id), [second.invitationId]);
  const other = await service.invite(token, { ...input, businessId: 'otro' });
  assert.equal(await service.revoke(token, 'nuevo'), true);
  assert.equal(await service.revoke(token, 'nuevo'), false);
  const current = await pool.query('SELECT invitation_id FROM business_invitations WHERE revoked_at IS NULL');
  assert.deepEqual(current.rows.map((row) => row.invitation_id), [other.invitationId]);
  await operator.revoke(token);
  await assert.rejects(service.invite(token, { ...input, businessId: 'tercero' }), InvitationAuthorizationError);
}
