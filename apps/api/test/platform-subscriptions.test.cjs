const assert = require('node:assert/strict');
const { test } = require('node:test');
const { subscriptionInput } = require('../dist/modules/platform/postgres-platform-subscriptions.js');

test('subscription dates are real civil dates and fees are whole COP', () => {
  const input = { monthlyFeeCop: 0, expiresOn: '2028-02-29', revision: 0 };
  assert.deepEqual(subscriptionInput(input), input);
  for (const invalid of [{ monthlyFeeCop: -1 }, { monthlyFeeCop: 1.5 }, { monthlyFeeCop: 1000000001 },
    { monthlyFeeCop: '0' }, { monthlyFeeCop: null }, { expiresOn: '2026-02-29' }, { expiresOn: '2026-04-31' },
    { expiresOn: '2028-02-29T00:00:00Z' }, { expiresOn: '1999-01-01' }, { revision: -1 }, { revision: 1.5 }]) {
    assert.throws(() => subscriptionInput({ ...input, ...invalid }), RangeError);
  }
});
