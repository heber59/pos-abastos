const assert = require('node:assert/strict');
const { test } = require('node:test');
const { CredentialAttempts } = require('../dist/modules/staff/credential-attempts.js');

test('limita el trabajo de credenciales concurrente y recupera un espacio al terminar', async () => {
  const limiter = new CredentialAttempts();
  const { promise, resolve } = Promise.withResolvers();
  const work = Array.from({ length: 4 }, () => limiter.run(() => promise));
  try {
    await assert.rejects(
      limiter.run(() => assert.fail('No debe iniciar trabajo adicional')),
      (error) => error.getStatus() === 429,
    );
  } finally {
    resolve();
    await Promise.all(work);
  }
  assert.equal(await limiter.run(async () => 'disponible'), 'disponible');
});
