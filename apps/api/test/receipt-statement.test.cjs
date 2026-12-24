const test = require('node:test');
const assert = require('node:assert/strict');
const { receiptRows, receiptEmail } = require('../dist/modules/cashier/receipt-email');

test('el correo y la factura muestran el abono parcial y el saldo vigente', () => {
  const data = {
    registeredAt: '2026-12-01T15:00Z', customerName: 'Ejemplo', reference: '9999999999999999',
    pending: '3000', net: '5000', loss: null,
    payments: [{ method: 'Efectivo', date: '2026-12-02T16:00Z', amount: '2000' }],
    sale: { total: '5000', payments: [], lines: [],
      settlement: { status: 'credit', balance: '5000', dueDate: '2026-12-30' } },
  };
  const body = receiptEmail(receiptRows(data, 'Mercado'));
  const ticket = receiptRows({ ...data, description: 'Gracias\nVuelve pronto' }, 'Mercado');
  assert.deepEqual(ticket.slice(4, 8).map(row => row.text),
    ['Cliente: Ejemplo', 'Gracias', 'Vuelve pronto', 'Productos']);
  assert.equal(receiptRows(data, 'Mercado')[5].text, 'Productos');
  assert.match(body, /Referencia: 9999999999999999/);
  assert.match(body, /Abono · Efectivo .*: \$ 2[.]?000/);
  assert.match(body, /Saldo pendiente: \$ 3[.]?000/);
  assert.doesNotMatch(body, /pagada/i);
});
