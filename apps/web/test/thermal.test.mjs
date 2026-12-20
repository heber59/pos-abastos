import assert from 'node:assert/strict';
import test from 'node:test';
import { rasterBytes, wrapText } from '../src/app/caja/ventas/[id]/thermal.js';

test('la térmica separa palabras y parte referencias largas sin perder caracteres', () => {
  const input = 'Piña ácida × 2 ' + 'A'.repeat(80);
  const measure = text => [...text].length * 14;
  const lines = wrapText(input, measure);
  assert.ok(lines.every(line => measure(line) <= 372));
  assert.equal(lines.join('').replaceAll(' ', ''), input.replaceAll(' ', ''));
});

test('ESC/POS codifica 384 puntos por fila, de mayor a menor bit y sin cortar papel', () => {
  const data = new Uint8ClampedArray(384 * 4 * 129).fill(255);
  for (const pixel of [0, 7, 383, 384 * 128 + 1]) data.fill(0, pixel * 4, pixel * 4 + 3);
  const bytes = rasterBytes({ data, height: 129 });
  assert.deepEqual([...bytes.slice(0, 11)], [27, 64, 29, 118, 48, 0, 48, 0, 128, 0, 129]);
  assert.equal(bytes[57], 1);
  const next = 10 + 128 * 48;
  assert.deepEqual([...bytes.slice(next, next + 9)], [29, 118, 48, 0, 48, 0, 1, 0, 64]);
  assert.equal(bytes.length, next + 8 + 48 + 3);
  assert.deepEqual([...bytes.slice(-3)], [10, 10, 10]);
});

test('la térmica distingue marcas de color rojo y amarillo por su luminosidad', () => {
  const data = new Uint8ClampedArray(384 * 4).fill(255);
  data.set([255, 0, 0, 255, 255, 255, 0, 255]);
  assert.equal(rasterBytes({ data, height: 1 })[10], 128);
});

test('RawBT recibe el ancho de la PT-210 y se rechazan recibos demasiado largos', async t => {
  const { rawBtIntent } = await import('../src/app/caja/ventas/[id]/thermal.js');
  const canvas = {
    getContext: () => ({
      measureText: text => ({ width: text.length * 10 }),
      fillRect() {}, fillText() {}, drawImage() {},
      getImageData: (_, __, width, height) => {
        assert.equal(width, 384);
        return { height, data: new Uint8ClampedArray(width * height * 4) };
      },
    }),
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.document; });
  const rows = [{ kind: 'merchant', text: 'Frutería' }, { kind: 'item', text: 'Piña', amount: '$ 4.500' }];
  const intent = rawBtIntent(rows, { naturalWidth: 64, naturalHeight: 64 });
  const match = /^intent:base64,([^#]+)#Intent;scheme=rawbt;package=ru\.a402d\.rawbtprinter;end;$/.exec(intent);
  assert.ok(match);
  const bytes = Buffer.from(match[1], 'base64');
  assert.deepEqual([...bytes.slice(0, 8)], [27, 64, 29, 118, 48, 0, 48, 0]);
  assert.deepEqual([...bytes.slice(-3)], [10, 10, 10]);
  assert.throws(() => rawBtIntent(Array(300).fill(rows[1])), RangeError);
});
