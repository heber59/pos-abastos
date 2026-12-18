import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sumAmounts,
  cashTotal,
  editMoneyInput,
  formatMoneyInput,
  moneyInputAmount,
  stockLabel,
} from '../src/app/caja/values.js';

test('moneyInputAmount normaliza formatos colombianos y decimales', () => {
  assert.equal(moneyInputAmount('$ 12.500'), '12500');
  assert.equal(moneyInputAmount('1 250,50'), '1250.50');
  assert.equal(moneyInputAmount('3500.75'), '3500.75');
  assert.equal(moneyInputAmount('abc'), '');
});

test('formatMoneyInput formatea miles con coma decimal', () => {
  assert.equal(formatMoneyInput('12500.5'), '$ 12.500,5');
  assert.equal(formatMoneyInput('invalido'), 'invalido');
});

test('un monto COP se puede volver a editar, borrar y enviar', () => {
  const formatted = formatMoneyInput('12344441');
  assert.equal(formatted, '$ 12.344.441');
  const edited = editMoneyInput(formatted).slice(0, -1);
  const updated = formatMoneyInput(edited);
  assert.equal(updated, '$ 1.234.444');
  assert.equal(moneyInputAmount(updated), '1234444');
  assert.equal(editMoneyInput('$ 12.345,67'), '12345,67');
  assert.equal(editMoneyInput(''), '');
});

test('stockLabel convierte gramos base a kg y preserva unidades', () => {
  assert.equal(stockLabel({ quantity: '2500', baseUnit: 'g' }), '2,5 kg');
  assert.equal(stockLabel({ quantity: '1000', baseUnit: 'g' }), '1 kg');
  assert.equal(stockLabel({ quantity: '12', baseUnit: 'unit' }), '12 unidades');
  assert.equal(stockLabel({ quantity: '12', baseUnit: 'unit' }, true), '12 uds.');
  assert.equal(stockLabel({ quantity: '2500', baseUnit: 'g' }, true), '2,5 kg');
});

test('cashTotal valida la cantidad y conserva el total de venta sin multiplicarlo', () => {
  assert.equal(cashTotal('2.5', '3000'), '3000');
  assert.equal(cashTotal('12', '48000'), '48000');
  assert.equal(cashTotal('1,25', '0.00'), null);
  assert.equal(cashTotal('2', '15.50'), '15.50');
  assert.equal(cashTotal('0', '3000'), null);
  assert.equal(cashTotal('-1', '3000'), null);
});

test('el total del carrito conserva las seis cifras decimales al dividir el pago', () => {
  assert.equal(sumAmounts(['0.1', '0.2']), sumAmounts(['0.25', '0.05']));
  assert.equal(sumAmounts(['999999999999.999999', '0.000001']), '1000000000000.000000');
});
