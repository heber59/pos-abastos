import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePdf, paginate } from '../src/app/caja/ventas/[id]/receipt-pdf.js';

const context = { measureText: value => ({ width: [...value].length * 7 }) };

test('mantiene producto e importe juntos y conserva tildes y referencias entre páginas', () => {
  const rows = [
    { kind: 'merchant', text: 'Frutería Doña Ángela' },
    { kind: 'info', text: 'A'.repeat(2100) },
    ...Array.from({ length: 100 }, (_, i) => [
      { kind: 'item', text: 'Piña × ' + i },
      { kind: 'amount', text: 'Caja grande', amount: '$ 20.500,50' },
    ]).flat(),
    { kind: 'total', text: 'Total', amount: '$ 2.050.050 COP' },
  ];
  const pages = paginate(context, rows);
  assert.ok(pages.length > 3);
  assert.equal(pages.flat().map(line => line.label).join(''), rows.map(row => row.text).join(''));
  assert.equal(pages.flat().filter(line => line.amount).length, 101);
  for (const page of pages) {
    assert.notEqual(page.at(-1).kind, 'item');
    assert.ok(page.every(line => line.y >= 50 && line.y < 550));
  }
});

test('un importe extenso tiene línea propia, sin superponerse a la cantidad', () => {
  const amount = '$ 999.999.999.999.999.999,999999999999 COP';
  const [page] = paginate(context, [{ kind: 'total', text: 'Total', amount }]);
  assert.equal(page.length, 2);
  assert.equal(page[0].label, 'Total');
  assert.equal(page[1].amount, amount);
});

test('el PDF declara cada imagen con longitud y referencias de objetos exactas', async () => {
  const file = encodePdf(2, i => Uint8Array.of(255, 216, i, 255, 217));
  assert.equal(file.type, 'application/pdf');
  const content = Buffer.from(await file.arrayBuffer()).toString('latin1');
  assert.ok(content.startsWith('%PDF-1.4'));
  assert.match(content, /\/Count 2 \/Kids \[4 0 R 6 0 R\]/);
  assert.equal(content.match(/\/DCTDecode \/Length 5/g).length, 2);
  const start = Number(content.match(/startxref\n(\d+)\n%%EOF/)[1]);
  assert.ok(content.slice(start).startsWith('xref\n0 8\n'));
  const offsets = content.slice(start).split('\n').slice(3, 10);
  offsets.forEach((line, i) => {
    assert.ok(content.slice(Number(line.slice(0, 10))).startsWith((i + 1) + ' 0 obj'));
  });
});

test('ajusta logos cuadrados y apaisados a la cabecera de PDF y térmica', async () => {
  const { logoBox } = await import('../src/app/caja/ventas/[id]/logo-box.js');
  assert.deepEqual(logoBox({ naturalWidth: 192, naturalHeight: 192 }, 120, 35), { width: 35, height: 35 });
  assert.deepEqual(logoBox({ naturalWidth: 800, naturalHeight: 200 }, 240, 96), { width: 240, height: 60 });
});

test('centra la marca junto al logo y reserva espacio para nombres largos', async () => {
  const { merchantHeader } = await import('../src/app/caja/ventas/[id]/logo-box.js');
  for (const [width, step] of [[368, 25], [372, 33]]) {
    for (const name of ['Abastos', 'Mercado de frutas y verduras '.repeat(4).trim()]) {
      const measure = text => text.length * 13;
      const header = merchantHeader({ naturalWidth: 120, naturalHeight: 160 }, name, measure, width, step);
      assert.equal(header.logoTop * 2 + header.box.height, header.height);
      assert.equal(header.textTop * 2 + header.lines.length * step, header.height);
      for (const line of header.lines) {
        assert.ok(header.center - measure(line) / 2 > header.box.width);
        assert.ok(header.center + measure(line) / 2 <= width);
      }
      const [[first]] = paginate(context, [{ kind: 'heading', text: 'Venta' }], header.height + 6);
      assert.ok(first.y >= 50 + header.height + 6);
    }
  }
});
