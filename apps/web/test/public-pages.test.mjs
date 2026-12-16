import { test } from 'node:test';
import assert from 'node:assert/strict';
import sitemap from '../src/app/sitemap.js';
import { homeUrl, pageMetadata, productSchema, publicPages } from '../src/features/public-clients/metadata.js';

test('la portada declara un único sitio con sus nombres de marca y URL canónica', () => {
  const site = JSON.parse(productSchema);
  assert.equal(site['@type'], 'WebSite');
  assert.equal(site.name, 'AlPos Sistem');
  assert.ok(site.alternateName.includes('AlPos'));
  assert.ok(site.alternateName.includes('Alposistem'));
  assert.equal(site.url, homeUrl);
  assert.equal(site.mainEntity['@type'], 'WebApplication');
  for (const path of Object.keys(publicPages)) {
    const metadata = pageMetadata(path);
    assert.equal(metadata.alternates.canonical, new URL(path, homeUrl).href);
    assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  }
});

test('el mapa incluye solo rutas públicas y excluye borradores hasta completar la información', () => {
  const keys = ['POS_LEGAL_ADDRESS', 'POS_LEGAL_EFFECTIVE_DATE'];
  const before = keys.map(key => process.env[key]);
  try {
    for (const key of keys) delete process.env[key];
    assert.deepEqual(sitemap().map(item => item.url), [homeUrl, homeUrl + 'sistema-pos']);
    assert.equal(pageMetadata('/privacidad').robots.index, false);
    process.env.POS_LEGAL_ADDRESS = 'Dirección de prueba';
    assert.equal(pageMetadata('/terminos').robots.index, false);
    process.env.POS_LEGAL_EFFECTIVE_DATE = '16 de diciembre de 2026';
    const paths = sitemap().map(item => new URL(item.url).pathname);
    assert.deepEqual(paths.sort(), ['/', '/cookies', '/derechos', '/privacidad', '/sistema-pos', '/terminos']);
    assert.ok(paths.every(path => pageMetadata(path).robots.index));
  } finally {
    keys.forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
  }
});
