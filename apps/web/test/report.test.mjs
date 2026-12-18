import assert from 'node:assert/strict';
import test from 'node:test';
import { reportRows } from '../src/app/negocio/report-rows.js';
import { cop } from '../src/app/caja/values.js';

test('el cierre y las ganancias distinguen ventas de abonos y exponen costos faltantes', () => {
  const item = { name: 'Naranja', quantity: '1500', baseUnit: 'g', amount: '4000' };
  const report = { start: '2026-12-01', finish: '2026-12-31', total: '4000', profit: '1000',
    products: [item], sales: [{ date: '2026-12-02T12:00:00Z', customer: 'Cliente', lines: [item],
      total: '4000', paid: '500', cost: '3000', profit: '1000' }] };
  const rows = reportRows(report, 'Tienda', true);
  assert.equal(rows.filter(r => r.text === 'Naranja · 1,5 kg').length, 2);
  assert.equal(rows.find(r => r.text === 'Pagado a la fecha').amount, cop(500));
  assert.equal(rows.find(r => r.text === 'Ganancia').amount, cop(1000));
  assert.equal(rows.find(r => r.text === 'Total vendido').amount, cop(4000));
  const missing = reportRows({ ...report, profit: null }, 'Tienda', false);
  assert.ok(missing.some(r => r.amount === 'Costo sin registrar'));
});
