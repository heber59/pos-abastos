const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Product } = require('../dist/modules/catalog/product.js');
const { PaymentSettings } = require('../dist/modules/payments/payment-settings.js');
const { captureSale } = require('../dist/modules/sales/sale.js');

const product = Product.create('fruta', {
  name: 'Fruta de prueba',
  baseUnit: 'g',
  formats: [
    { id: 'kg', name: 'Kilogramo', kind: 'fixed', factorToBase: '1000', saleEnabled: true },
    { id: 'variable', name: 'Bulto pesado', kind: 'variable-weight', saleEnabled: true },
    { id: 'solo-compra', name: 'Solo compra', kind: 'fixed', factorToBase: '1000', saleEnabled: false },
  ],
});
const settings = PaymentSettings.create({
  offerSalesReceipt: true,
  methods: [
    { id: 'efectivo', name: 'Efectivo', requiresReference: false, requiresSupport: false },
    { id: 'traslado', name: 'Transferencia de prueba', requiresReference: true, requiresSupport: true },
  ],
  destinations: [
    { id: 'caja', methodId: 'efectivo', name: 'Caja de prueba', active: true },
    { id: 'destino', methodId: 'traslado', name: 'Destino de prueba', active: true },
    { id: 'antiguo', methodId: 'traslado', name: 'Destino inactivo', active: false },
  ],
});
const line = { product, formatId: 'kg', quantity: '1.25', totalPrice: '1250.05' };
const cash = { methodId: 'efectivo', destinationId: 'caja', amount: '800' };
const transfer = { methodId: 'traslado', destinationId: 'destino', amount: '450.05', reference: ' OP-01 ', supportId: 'soporte-01' };

function input(overrides = {}) {
  return { customerId: 'comprador-01', lines: [line], payments: [cash, transfer], ...overrides };
}

test('registra cliente, conversión y cobros combinados con importes exactos', () => {
  const sale = captureSale(input(), settings);
  assert.equal(sale.customerId, 'comprador-01');
  assert.equal(sale.total, '1250.05');
  assert.equal(sale.paidAmount, '1250.05');
  assert.deepEqual(sale.settlement, { status: 'paid', balance: '0' });
  assert.deepEqual(sale.lines[0], {
    movement: {
      productId: 'fruta', operation: 'sale', formatId: 'kg', formatName: 'Kilogramo',
      baseUnit: 'g', quantity: '1.25', kind: 'fixed', factorToBase: '1000', normalizedQuantity: '1250',
    },
    productName: 'Fruta de prueba', lineTotal: '1250.05',
  });
  assert.deepEqual(sale.payments[1], {
    methodId: 'traslado', methodName: 'Transferencia de prueba',
    destinationId: 'destino', destinationName: 'Destino de prueba',
    amount: '450.05', reference: 'OP-01', supportId: 'soporte-01',
  });
});

test('conserva el peso variable y cobra el total de venta', () => {
  const sale = captureSale(input({
    lines: [{ product, formatId: 'variable', quantity: '2', effectiveBaseQuantity: '20100.000000000000001', totalPrice: '20.01' }],
    payments: [{ ...cash, amount: '20.01' }],
  }), settings);
  assert.equal(sale.lines[0].movement.effectiveBaseQuantity, '20100.000000000000001');
  assert.equal(sale.lines[0].lineTotal, '20.01');
});

test('cobra el total negociado por doce formatos sin calcular un precio unitario', () => {
  const negotiated = { product, formatId: 'kg', quantity: '12', totalPrice: '200000.00' };
  const sale = captureSale(input({
    lines: [negotiated],
    payments: [{ ...cash, amount: '200000' }],
  }), settings);
  assert.equal(sale.lines[0].unitPrice, undefined);
  assert.equal(sale.lines[0].movement.normalizedQuantity, '12000');
  assert.equal(sale.lines[0].lineTotal, '200000');
  assert.equal(sale.total, '200000');
  assert.throws(() => captureSale(input({ lines: [{ ...negotiated, totalPrice: undefined }] }), settings), RangeError);
});

test('exige vencimiento para crédito total o parcial y mantiene la suma exacta', () => {
  const dueDate = '2026-12-15';
  const partial = captureSale(input({ payments: [cash], dueDate }), settings);
  const credit = captureSale(input({ payments: [], dueDate }), settings);
  assert.deepEqual(partial.settlement, { status: 'credit', balance: '450.05', dueDate });
  assert.deepEqual(credit.settlement, { status: 'credit', balance: '1250.05', dueDate });
  assert.throws(() => captureSale(input({ payments: [], dueDate: '2026-11-31' }), settings), /Fecha de vencimiento/);
  assert.throws(() => captureSale(input({ payments: [cash] }), settings), /Fecha de vencimiento/);
  assert.throws(() => captureSale(input({ payments: [cash, { ...transfer, amount: '450.06' }] }), settings), /superan/);
});

test('aplica la configuración de referencias y destinos a cada cobro', () => {
  for (const changes of [
    { destinationId: 'antiguo' }, { destinationId: 'caja' }, { reference: undefined },
    { reference: ' ' }, { supportId: undefined }, { supportId: '' }, { amount: '0' },
  ]) {
    assert.throws(() => captureSale(input({ payments: [cash, { ...transfer, ...changes }] }), settings), RangeError);
  }
  const partial = captureSale(input({
    payments: [{ ...cash, reference: 'opcional', supportId: 'adjunto' }], dueDate: '2026-12-15',
  }), settings);
  assert.equal(partial.payments[0].reference, 'opcional');
  assert.equal(partial.payments[0].supportId, 'adjunto');
  assert.throws(() => captureSale(input(), settings.inactivateDestination('destino')), /destino activo/);
  assert.equal(partial.payments[0].destinationName, 'Caja de prueba');
});

test('la venta rápida exige pago completo', () => {
  assert.equal(captureSale(input({ customerId: null }), settings).customerId, null);
  for (const payments of [[], [cash]]) {
    assert.throws(() => captureSale(input({ customerId: null, payments, dueDate: '2026-12-15' }), settings), /cliente/);
  }
});

test('rechaza ventas con identificador vacío o sin líneas y formatos no aptos para venta', () => {
  assert.throws(() => captureSale(input({ customerId: '' }), settings), /identificador/);
  assert.throws(() => captureSale(input({ lines: [] }), settings), /al menos una línea/);
  for (const changes of [{ formatId: 'solo-compra' }, { quantity: '0' }, { totalPrice: '-0.01' }]) {
    assert.throws(() => captureSale(input({ lines: [{ ...line, ...changes }] }), settings), RangeError);
  }
});

test('suma varias líneas por encima del entero seguro sin redondear', () => {
  const sale = captureSale(input({
    lines: [
      { ...line, quantity: '1', totalPrice: '9007199254740993.001' },
      { ...line, quantity: '0.1', totalPrice: '0.02' },
    ],
    payments: [{ ...cash, amount: '9007199254740993.021' }],
  }), settings);
  assert.equal(sale.total, '9007199254740993.021');
  assert.equal(sale.settlement.balance, '0');
});
