import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogLayout, filterProducts } from '../src/app/caja/grid-columns.mjs';

test('hasta cinco productos se organizan en tres columnas sin cambiar el tamaño de las tarjetas', () => {
  for (const count of [1, 2, 3, 4, 5]) {
    const layout = catalogLayout(count);
    assert.equal(layout.columns, 3);
    assert.equal(layout.rows, 2);
  }
});

test('desde el noveno producto se muestran dos filas y el resto con desplazamiento', () => {
  assert.equal(catalogLayout(8).rows, 3);
  assert.equal(catalogLayout(9).rows, 2);
  assert.equal(catalogLayout(100).rows, 2);
});

test('busca en todo el catálogo por nombre o código conservando ceros', () => {
  const items = Array.from({ length: 105 }, () => ({ name: 'Papa' }));
  const last = { name: 'Limón', code: '001-A' };
  items.push(last);
  assert.deepEqual(filterProducts(items, ' LIMON '), [last]);
  assert.deepEqual(filterProducts(items, '001-a'), [last]);
  assert.deepEqual(filterProducts(items, '002'), []);
  assert.equal(filterProducts(items, ''), items);
});
