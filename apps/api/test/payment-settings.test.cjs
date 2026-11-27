const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');

const cash = { id: 'efectivo', name: 'Efectivo', requiresReference: false, requiresSupport: false };
const transfer = {
  id: 'transferencia',
  name: 'Transferencia',
  requiresReference: true,
  requiresSupport: true,
};
const register = { id: 'caja', methodId: cash.id, name: 'Caja', active: true };
const destination = { id: 'destino-a', methodId: transfer.id, name: 'Destino A', active: true };
const input = {
  offerSalesReceipt: true,
  methods: [cash, transfer],
  destinations: [register, destination],
};

test('configura medios, destinos, requisitos de cobro y oferta de comprobante', () => {
  const settings = PaymentSettings.create(input);
  assert.deepEqual(settings.selectForNewPayment(cash.id, register.id), {
    method: cash,
    destination: register,
  });
  assert.deepEqual(settings.selectForNewPayment(transfer.id, destination.id), {
    method: transfer,
    destination,
  });
  assert.equal(settings.configuration.offerSalesReceipt, true);
  assert.equal(PaymentSettings.create({ ...input, offerSalesReceipt: false }).configuration.offerSalesReceipt, false);
  const referenceOnly = PaymentSettings.create({
    ...input, methods: [cash, { ...transfer, requiresSupport: false }],
  });
  assert.equal(referenceOnly.selectForNewPayment(transfer.id, destination.id).method.requiresReference, true);
  assert.equal(referenceOnly.selectForNewPayment(transfer.id, destination.id).method.requiresSupport, false);
});

test('inactiva un destino conservando su identidad para resolver el historial', () => {
  const settings = PaymentSettings.create(input);
  const updated = settings.inactivateDestination(destination.id);
  assert.deepEqual(updated.findDestination(destination.id), { ...destination, active: false });
  assert.deepEqual(settings.findDestination(destination.id), destination);
  assert.equal(updated.inactivateDestination(destination.id), updated);
  assert.throws(() => updated.selectForNewPayment(transfer.id, destination.id), RangeError);
  assert.deepEqual(updated.selectForNewPayment(cash.id, register.id).destination, register);
});

test('rechaza destinos ajenos al medio, inexistentes o duplicados y medios duplicados', () => {
  const settings = PaymentSettings.create(input);
  assert.throws(() => settings.selectForNewPayment(cash.id, destination.id), RangeError);
  assert.throws(() => settings.selectForNewPayment('otro', destination.id), RangeError);
  assert.throws(() => settings.selectForNewPayment(cash.id, 'otro'), RangeError);
  assert.throws(() => settings.inactivateDestination('otro'), RangeError);
  assert.throws(() => PaymentSettings.create({ ...input, methods: [cash, { ...cash, id: ' efectivo ' }] }), RangeError);
  assert.throws(() => PaymentSettings.create({ ...input, destinations: [register, register] }), RangeError);
  assert.throws(() => PaymentSettings.create({ ...input, destinations: [{ ...register, methodId: 'otro' }] }), RangeError);
});
