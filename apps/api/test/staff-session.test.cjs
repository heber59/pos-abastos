const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { test } = require('node:test');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

test('rechaza tokens mal formados sin consultar la base de datos', async () => {
  const repo = new PostgresStaffSessionRepository({ query: () => assert.fail('Consulta inesperada') });
  for (const token of ['', undefined, 'a'.repeat(42) + '\n', 'x'.repeat(44)]) {
    assert.equal(await repo.resolve(token), null);
    assert.equal(await repo.revoke(token), false);
  }
});

test('genera tokens distintos y escribe el hash binario', async () => {
  const parameters = [];
  const repo = new PostgresStaffSessionRepository({
    async query(_sql, values) {
      parameters.push(values);
      return { rowCount: 1 };
    },
  });
  const expiration = new Date('2030-01-01T00:00:00Z');
  const issue = () => repo.issue({ staffId: 'personal' }, 'negocio', expiration);
  const first = await issue();
  const second = await issue();
  assert.notEqual(first.token, second.token);
  assert.match(first.token, /^[\w-]{43}$/);
  assert.deepEqual(parameters[0], [
    createHash('sha256').update(first.token).digest(), 'negocio', 'personal', expiration.toISOString(),
  ]);
});
