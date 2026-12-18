const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Product } = require('../dist/modules/catalog/product.js');
const { capturePurchase } = require('../dist/modules/purchases/purchase.js');

function oranges() {
  return Product.create('naranja', {
    name: 'Naranja',
    baseUnit: 'g',
    formats: [{ id: 'costal', name: 'Costal', kind: 'fixed', factorToBase: '20000', saleEnabled: true }],
  });
}

function purchaseInput(overrides = {}) {
  return {
    date: '2026-11-27',
    lines: [{ product: oranges(), unit: 'kg', quantity: '40', lineCost: '100.30' }],
    paidAmount: '100.3',
    ...overrides,
  };
}

test('captura los datos de compra en kilogramos sin depender de los empaques de venta', () => {
  const product = oranges();
  const purchase = capturePurchase(purchaseInput({
    lines: [
      { product, unit: 'kg', quantity: '40', lineCost: '40.1' },
      { product, unit: 'kg', quantity: '20.12525', lineCost: '60.20' },
    ],
  }));

  assert.equal(purchase.date, '2026-11-27');
  assert.equal(purchase.total, '100.3');
  assert.deepEqual(purchase.lines[0], {
    lineCost: '40.1',
    movement: {
      productId: 'naranja',
      operation: 'purchase',
      formatId: 'kg',
      formatName: 'Kilogramo',
      baseUnit: 'g',
      quantity: '40',
      kind: 'fixed',
      factorToBase: '1000',
      normalizedQuantity: '40000',
    },
  });
  assert.equal(purchase.lines[1].movement.normalizedQuantity, '20125.25');
  assert.deepEqual(purchase.payment, { status: 'paid', paidAmount: '100.3', balance: '0' });
});

test('preserva el costo y el factor capturados al editar el catálogo', () => {
  const input = purchaseInput();
  const purchase = capturePurchase(input);
  const line = input.lines[0];
  const edited = line.product.edit({
    formats: line.product.configuration.formats.map((format) =>
      format.id === 'costal' ? { ...format, factorToBase: '25000' } : format),
  });
  input.lines[0] = { ...line, product: edited, lineCost: '30' };
  const later = capturePurchase({ ...input, paidAmount: '30' });

  assert.equal(later.lines[0].movement.normalizedQuantity, '40000');
  assert.equal(purchase.lines[0].movement.normalizedQuantity, '40000');
  assert.equal(purchase.lines[0].movement.factorToBase, '1000');
  assert.equal(purchase.lines[0].lineCost, '100.3');
});

test('deriva el pago parcial o deuda y calcula el saldo decimal exacto', () => {
  const dueDate = '2026-12-15';
  const partial = capturePurchase(purchaseInput({ paidAmount: '0.1', dueDate }));
  const debt = capturePurchase(purchaseInput({ paidAmount: '0', dueDate }));

  assert.deepEqual(partial.payment, { status: 'partial', paidAmount: '0.1', balance: '100.2', dueDate });
  assert.deepEqual(debt.payment, { status: 'debt', paidAmount: '0', balance: '100.3', dueDate });
});

test('preserva montos por encima del entero seguro y admite costos sin cargo', () => {
  const product = oranges();
  const purchase = capturePurchase(purchaseInput({
    lines: [
      { product, unit: 'kg', quantity: '20', lineCost: '9007199254740993.001' },
      { product, unit: 'kg', quantity: '20', lineCost: '0.01' },
      { product, unit: 'kg', quantity: '20', lineCost: '0' },
    ],
    paidAmount: '9007199254740993',
    dueDate: '2026-12-15',
  }));
  assert.equal(purchase.total, '9007199254740993.011');
  assert.equal(purchase.payment.balance, '0.011');
});

test('rechaza fechas imposibles, vencimiento faltante y abonos inconsistentes', () => {
  assert.throws(() => capturePurchase(purchaseInput({ date: '2026-02-29' })), /Fecha de compra/);
  assert.throws(() => capturePurchase(purchaseInput({ date: '0000-01-01' })), /Fecha de compra/);
  assert.throws(() => capturePurchase(purchaseInput({ date: '27\/11\/2026' })), /Fecha de compra/);
  assert.throws(() => capturePurchase(purchaseInput({ paidAmount: '0' })), /Fecha de vencimiento/);
  assert.throws(() => capturePurchase(purchaseInput({
    paidAmount: '1',
    dueDate: '2026-04-31',
  })), /Fecha de vencimiento/);
  for (const paidAmount of ['-1', '1,2', '1e0']) {
    assert.throws(() => capturePurchase(purchaseInput({ paidAmount })), /Monto pagado/);
  }
  assert.throws(() => capturePurchase(purchaseInput({ paidAmount: '100.31' })), /supera el total/);
});

test('rechaza líneas inválidas y no permite usar una presentación como unidad de entrada', () => {
  const input = purchaseInput();
  const [line] = input.lines;
  assert.throws(() => capturePurchase({ ...input, lines: [] }), /al menos una línea/);
  for (const override of [
    { unit: 'unit' },
    { unit: 'costal' },
    { quantity: '0' },
    { lineCost: '-10' },
  ]) {
    assert.throws(() => capturePurchase({ ...input, lines: [{ ...line, ...override }] }), RangeError);
  }
});

test('la merma preserva el costo y descuenta únicamente la cantidad indicada', () => {
  const [line] = purchaseInput().lines;
  const capture = loss => capturePurchase(purchaseInput({
    lines: [{ ...line, loss, destination: 'donate' }],
  }));
  assert.equal(capture('1.25').total, '100.3');
  assert.deepEqual(capture('1.25').lines[0].loss, {
    quantity: '1.25', destination: 'donate', netBase: '38750',
  });
  for (const amount of ['-1', '40', '41']) assert.throws(() => capture(amount), RangeError);
});
