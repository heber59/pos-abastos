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
const { PostgresStaffCredentials } = require('../dist/modules/staff/postgres-staff-credentials.js');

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
        '013-staff-credentials.sql', '015-platform-operator.sql', '016-business-invitations.sql',
        '017-invitation-acceptance.sql', '026-seller-permissions.sql', '029-staff-accounts.sql',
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
  assert.equal(await service.accept(secret, 'admin', password), null);
  const revoked = new URLSearchParams(new URL(sent[1].invitationUrl).hash.slice(1)).get('token');
  assert.equal(await service.accept(revoked, 'admin', password), null);
  await verifyAcceptance(pool, service, sent, token, input, password);
  await operator.revoke(token);
  await assert.rejects(service.invite(token, { ...input, businessId: 'tercero' }), InvitationAuthorizationError);
}

async function verifyAcceptance(pool, service, sent, operator, input, password) {
  const readToken = () => new URLSearchParams(new URL(sent.at(-1).invitationUrl).hash.slice(1)).get('token');
  const accept = (secret) => service.accept(secret, ' Admin ', password);
  const expired = await service.invite(operator, { ...input, businessId: 'caducado' });
  await pool.query(`UPDATE business_invitations SET issued_at = clock_timestamp() - interval '2 days',
    expires_at = clock_timestamp() - interval '1 day' WHERE invitation_id = $1`, [expired.invitationId]);
  assert.equal(await accept(readToken()), null);
  await service.invite(operator, { ...input, businessId: 'aceptado' });
  const old = readToken();
  const invitation = await service.resend(operator, 'aceptado', input.email, input.expiresAt);
  const current = readToken();
  assert.equal(await accept(old), null);

  await pool.query(`CREATE FUNCTION fixture_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'Fallo de auditoría de prueba'; END; $$`);
  await pool.query(`CREATE TRIGGER fixture_fail_audit BEFORE INSERT ON staff_creation_events
    FOR EACH ROW EXECUTE FUNCTION fixture_fail_audit()`);
  await assert.rejects(accept(current), { code: 'P0001' });
  const failed = await pool.query(`SELECT consumed_at,
    EXISTS (SELECT 1 FROM staff_memberships WHERE business_id = 'aceptado') AS membership
    FROM business_invitations WHERE invitation_id = $1`, [invitation.invitationId]);
  assert.deepEqual(failed.rows[0], { consumed_at: null, membership: false });
  await pool.query('DROP TRIGGER fixture_fail_audit ON staff_creation_events');

  const results = await Promise.all([accept(current), accept(current)]);
  assert.deepEqual(results.filter(Boolean), ['https://pos.example.test/acceso']);
  assert.equal(await accept(current), null);
  assert.equal(await service.revoke(operator, 'aceptado'), false);
  const staff = new PostgresStaffCredentials(pool);
  const session = await staff.signIn('aceptado', 'admin', password, input.expiresAt);
  const principal = await new PostgresStaffSessionRepository(pool).resolve(session.token);
  assert.equal(principal.businessId, 'aceptado');
  assert.equal(principal.role, 'administrator');
  assert.equal(await staff.signIn('otro', 'admin', password, input.expiresAt), null);
  const event = await pool.query(
    'SELECT invitation_id, database_operator, actor_staff_id FROM staff_creation_events WHERE staff_id = $1',
    [principal.staffId],
  );
  assert.deepEqual(event.rows[0], { invitation_id: invitation.invitationId, database_operator: null, actor_staff_id: null });
}
