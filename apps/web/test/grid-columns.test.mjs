import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogLayout } from '../src/app/caja/grid-columns.mjs';

test('la tercera columna queda para cliente solo si hay espacio y menos de seis productos', () => {
  for (const count of [4, 5]) {
    const layout = catalogLayout(count, 960, 1);
    assert.equal(layout.separate, false);
    assert.equal(layout.columns, 2);
    assert.equal(layout.rows, Math.ceil(count / 2));
    assert.equal(catalogLayout(count, 360, 1).separate, true);
  }
});

test('seis productos forman dos filas y hasta nueve caben en tres', () => {
  for (const count of [6, 7, 8, 9]) {
    const layout = catalogLayout(count, 1920, 1);
    assert.equal(layout.separate, true);
    assert.equal(layout.columns, 3);
    assert.equal(layout.rows, count === 6 ? 2 : 3);
  }
});

test('la página siguiente conserva el flujo separado y se ajusta si cambia el catálogo', () => {
  assert.deepEqual(catalogLayout(10, 1024, 2),
    { separate: true, columns: 3, rows: 1, page: 2, pages: 2, start: 9 });
  assert.equal(catalogLayout(9, 1024, 2).page, 1);
});
