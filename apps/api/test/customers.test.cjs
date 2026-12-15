const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Customer } = require('../dist/modules/customers/customer.js');

test('la ficha conserva la identificación textual y limita los campos del cliente', () => {
  const customer = Customer.create('cliente-ficticio', {
    name: ' Cliente Ficticio ',
    documentNumber: ' 0012-A.7 ',
    email: ' contacto@example.test ',
    contact: ' Mensaje en la tarde ',
    address: 'Campo ajeno',
  });

  assert.equal(customer.id, 'cliente-ficticio');
  assert.deepEqual(customer.profile, {
    name: 'Cliente Ficticio',
    documentNumber: '0012-A.7',
    email: 'contacto@example.test',
    contact: 'Mensaje en la tarde',
  });
});

test('exige nombre y identificación textual y acepta una ficha sin datos opcionales', () => {
  const minimum = { name: 'Cliente Ficticio', documentNumber: '0001', contact: ' ' };
  const customer = Customer.create('cliente-ficticio', minimum);
  assert.equal(customer.profile.documentNumber, '0001');
  assert.equal(customer.profile.email, undefined);
  assert.equal(customer.profile.contact, undefined);

  assert.throws(() => Customer.create('cliente-ficticio', { ...minimum, name: ' ' }), RangeError);
  assert.throws(() => Customer.create('cliente-ficticio', { ...minimum, documentNumber: '' }), RangeError);
  assert.throws(() => Customer.create('cliente-ficticio', { ...minimum, documentNumber: 1 }), RangeError);
  assert.throws(() => Customer.create('cliente-ficticio', { ...minimum, email: 1 }), RangeError);
});
