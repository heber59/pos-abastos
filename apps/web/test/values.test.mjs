import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cashTotal,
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

test('stockLabel convierte gramos base a kg y preserva unidades', () => {
  assert.equal(stockLabel({ quantity: '2500', baseUnit: 'g' }), '2,5 kg');
  assert.equal(stockLabel({ quantity: '1000', baseUnit: 'g' }), '1 kg');
  assert.equal(stockLabel({ quantity: '12', baseUnit: 'unit' }), '12 unidades');
});

test('cashTotal multiplica con precisión exacta y respeta precio negociado', () => {
  assert.equal(cashTotal('2.5', '3000'), '7500.0');
  assert.equal(cashTotal('12', '48000', true), '48000');
  assert.equal(cashTotal('0', '3000'), null);
  assert.equal(cashTotal('-1', '3000'), null);
});
