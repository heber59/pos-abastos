const assert = require('node:assert/strict');
const test = require('node:test');
const { smtpInvitationDelivery } = require('../dist/modules/platform/smtp-invitation-delivery');

const config = { POS_SMTP_HOST: 'localhost', POS_SMTP_FROM: 'pos@example.test' };

test('SMTP permanece desactivado si el operador no configura el servidor', () => {
  assert.equal(smtpInvitationDelivery({}), undefined);
});

test('SMTP rechaza configuración parcial, buzones inválidos y transporte sin TLS', () => {
  for (const override of [
    { POS_SMTP_FROM: '' },
    { POS_SMTP_FROM: 'POS <pos@example.test>' },
    { POS_SMTP_PORT: '65536' },
    { POS_SMTP_TLS: 'plain' },
    { POS_SMTP_USER: 'operator' },
  ]) {
    assert.throws(() => smtpInvitationDelivery({ ...config, ...override }), /configuración SMTP/);
  }
});

test('SMTP valida el destinatario antes de conectarse', async () => {
  const delivery = smtpInvitationDelivery(config);
  await assert.rejects(delivery.deliver({ email: 'POS <pos@example.test>' }), /destinatario/);
});
