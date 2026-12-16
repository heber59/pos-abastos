import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import manifest from '../src/app/manifest.js';

const assets = new URL('../public/', import.meta.url);

test('AlPos inicia por el acceso de cada rol en una ventana independiente', async () => {
  const app = manifest();
  assert.equal(app.start_url, '/acceso');
  assert.equal(app.scope, '/');
  assert.equal(app.display, 'standalone');
  assert.ok(app.icons.some(icon => icon.purpose === 'maskable'));
  assert.deepEqual(new Set(app.icons.map(icon => icon.sizes)), new Set(['192x192', '512x512']));
  for (const icon of [...app.icons, { src: '/alpos-180.png', sizes: '180x180' }]) {
    const data = await readFile(new URL(icon.src.slice(1), assets));
    assert.equal(data.toString('ascii', 1, 4), 'PNG');
    assert.equal(data.readUInt32BE(16) + 'x' + data.readUInt32BE(20), icon.sizes);
  }
});

async function worker(fetch) {
  const handlers = {};
  const origin = 'https://alposistem.com';
  runInNewContext(await readFile(new URL('sw.js', assets), 'utf8'), {
    self: { location: { origin }, addEventListener: (name, listener) => { handlers[name] = listener; } },
    URL, Response, fetch,
  });
  return (path, method = 'GET', mode = 'navigate') => {
    let response;
    handlers.fetch({
      request: { url: new URL(path, origin).href, method, mode },
      respondWith: result => { response = result; },
    });
    return response;
  };
}

test('el aviso de desconexión no interviene en escrituras, API ni solicitudes internas', async () => {
  const handle = await worker(() => { throw new Error('No debía iniciar otra petición'); });
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(handle('/caja', method), undefined);
  assert.equal(handle('/api/health'), undefined);
  assert.equal(handle('/caja', 'GET', 'cors'), undefined);
  assert.equal(handle('https://example.org/'), undefined);
});

test('la navegación respeta las respuestas del servidor y ante desconexión no revela datos', async () => {
  const original = new Response(null, { status: 403 });
  const online = await worker(async () => original);
  assert.equal(await online('/negocio'), original);
  const offline = await worker(async () => { throw new TypeError('offline'); });
  const response = await offline('/caja/ventas/privada?token=secreto');
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const html = await response.text();
  assert.match(html, /Volver a AlPos/);
  assert.doesNotMatch(html, /privada|secreto/);
});
