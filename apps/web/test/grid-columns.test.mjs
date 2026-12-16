import test from 'node:test';
import assert from 'node:assert/strict';
import { gridColumns } from '../src/app/caja/grid-columns.mjs';

test('diez productos caben sin desplazamiento en escritorio, tablet y móvil', () => {
  for (const [width, height] of [[1844, 1013], [957, 704], [764, 644], [346, 625]]) {
    const cols = gridColumns(10, width, height);
    const rows = Math.ceil(10 / cols);
    assert.ok(cols * 136 + (cols - 1) * 8 <= width);
    assert.ok(rows * 112 + (rows - 1) * 8 <= height);
  }
});

test('con un catálogo largo conserva tarjetas legibles y permite desplazamiento', () => {
  assert.equal(gridColumns(100, 346, 625), 2);
  assert.equal(gridColumns(100, 120, 100), 1);
});
