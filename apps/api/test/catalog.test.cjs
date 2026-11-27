const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Product } = require('../dist/modules/catalog/product.js');

const purchaseOnly = { purchaseEnabled: true, saleEnabled: false };
const saleOnly = { purchaseEnabled: false, saleEnabled: true };
const purchaseAndSale = { purchaseEnabled: true, saleEnabled: true };

function fixed(id, name, factorToBase, operations = purchaseAndSale) {
  return { id, name, kind: 'fixed', factorToBase, ...operations };
}

function variableWeight(operations = purchaseAndSale) {
  return { id: 'variable', name: 'Costal pesado', kind: 'variable-weight', ...operations };
}

function oranges(formats) {
  return Product.create('naranja', { name: 'Naranja', baseUnit: 'g', formats });
}

function capture(product, formatId, quantity, operation = 'sale', effectiveBaseQuantity) {
  return product.captureMovement({ operation, formatId, quantity, effectiveBaseQuantity });
}

test('convierte kilos, gramos y costales de naranja a gramos', () => {
  const product = oranges([
    fixed('costal', 'Costal', '20000'),
    fixed('kg', 'Kilogramo', '1000', saleOnly),
    fixed('g', 'Gramo', '1', saleOnly),
  ]);

  assert.equal(capture(product, 'costal', '2', 'purchase').normalizedQuantity, '40000');
  assert.equal(capture(product, 'costal', '1').normalizedQuantity, '20000');
  assert.equal(capture(product, 'kg', '1.250').normalizedQuantity, '1250');
  assert.equal(capture(product, 'g', '1250').normalizedQuantity, '1250');
});

test('respeta los formatos habilitados por cada operación', () => {
  const product = oranges([
    fixed('costal', 'Costal', '20000'),
    fixed('lona', 'Lona', '40000', purchaseOnly),
    fixed('caja', 'Caja', '8000', saleOnly),
  ]);

  assert.throws(() => capture(product, 'lona', '1'), /no está habilitado/);
  assert.throws(() => capture(product, 'caja', '1', 'purchase'), /no está habilitado/);
  assert.throws(() => capture(product, 'g', '1'), /no pertenece/);
  assert.equal(capture(product, 'lona', '1', 'purchase').normalizedQuantity, '40000');
  assert.equal(capture(product, 'caja', '1').normalizedQuantity, '8000');
});

test('multiplica una cantidad por empaque en productos que se cuentan en unidades', () => {
  const product = Product.create('mango', {
    name: 'Mango',
    baseUnit: 'unit',
    formats: [fixed('caja', 'Caja de mangos', '18')],
  });

  assert.equal(capture(product, 'caja', '3').normalizedQuantity, '54');
  assert.throws(() => product.edit({ formats: [variableWeight()] }), /requiere gramos/);
});

test('exige el peso total real para los formatos de peso variable', () => {
  const product = oranges([variableWeight(), fixed('kg', 'Kilogramo', '1000')]);
  assert.throws(() => capture(product, 'variable', '2'), /requiere el peso total/);
  assert.throws(() => capture(product, 'variable', '2', 'purchase', '0.00'), /mayor que cero/);
  assert.throws(() => capture(product, 'kg', '1', 'sale', '1000'), /solo aplica/);
  assert.deepEqual(capture(product, 'variable', '2', 'purchase', '39600.50'), {
    productId: 'naranja',
    operation: 'purchase',
    formatId: 'variable',
    formatName: 'Costal pesado',
    baseUnit: 'g',
    quantity: '2',
    kind: 'variable-weight',
    effectiveBaseQuantity: '39600.5',
    normalizedQuantity: '39600.5',
  });
});

test('rechaza cantidades y factores inválidos sin redondear cantidades válidas', () => {
  const product = oranges([fixed('g', 'Gramo', '0.2')]);
  for (const invalid of ['0', '0.00', '-1', '1,25', '1e3', 'NaN', '']) {
    assert.throws(() => capture(product, 'g', invalid), /Cantidad/);
    assert.throws(() => oranges([fixed('g', 'Gramo', invalid)]), /Factor a unidad base/);
  }

  assert.equal(capture(product, 'g', '0.1').normalizedQuantity, '0.02');
  assert.equal(capture(product, 'g', '9007199254740993').normalizedQuantity, '1801439850948198.6');
});

test('valida nombres y claves de formato al crear o editar la configuración', () => {
  assert.throws(() => oranges([fixed('g', 'Gramo', '1'), fixed(' g ', 'Gramo', '1')]), /ya existe/);
  assert.throws(() => oranges([fixed('g', ' ', '1')]), /Nombre del formato/);
  const product = oranges([fixed('costal', 'Costal', '20000')]);
  assert.throws(() => product.edit({ name: ' ' }), /Nombre del producto/);
});

test('editar el producto conserva un snapshot histórico serializable', () => {
  const formats = [fixed('costal', 'Costal', '20000')];
  const product = oranges(formats);
  const history = capture(product, 'costal', '1');
  formats[0].factorToBase = '19000';
  assert.equal(capture(product, 'costal', '1').normalizedQuantity, '20000');

  const revised = product.edit({
    name: 'Naranja Valencia',
    formats: [fixed('costal', 'Costal pequeño', '15000')],
  });

  assert.equal(revised.id, product.id);
  assert.equal(revised.configuration.name, 'Naranja Valencia');
  assert.equal(capture(revised, 'costal', '1').normalizedQuantity, '15000');
  assert.deepEqual(JSON.parse(JSON.stringify(history)), {
    productId: 'naranja',
    operation: 'sale',
    formatId: 'costal',
    formatName: 'Costal',
    baseUnit: 'g',
    quantity: '1',
    kind: 'fixed',
    factorToBase: '20000',
    normalizedQuantity: '20000',
  });
});
