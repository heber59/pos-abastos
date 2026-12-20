import { test } from 'node:test';
import assert from 'node:assert/strict';
import sitemap from '../src/app/sitemap.js';
import { homeUrl, pageMetadata, productSchema, publicPages, pricingSchema, pesos } from '../src/features/public-clients/metadata.js';

test('separa la suscripción de la visita opcional en pesos colombianos', () => {
  const [plan, service] = JSON.parse(pricingSchema).itemListElement;
  assert.equal(plan.price, 69900);
  assert.equal(plan.priceSpecification.billingDuration, 'P1M');
  assert.equal(service.price, 599900);
  assert.equal(service.itemOffered['@type'], 'Service');
  assert.equal(pesos(plan.price + service.price), '$669.800');
  assert.equal(JSON.parse(productSchema).mainEntity.offers.price, plan.price);
  for (const offer of [plan, service]) {
    assert.equal(offer.priceCurrency, 'COP');
    assert.equal(offer.seller['@type'], 'Organization');
    assert.equal(new URL(offer.url).pathname, '/precios');
  }
});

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
    const commercial = ['/', '/sistema-pos', '/pos-para-fruver', '/ventas-por-kilo', '/precios'];
    assert.deepEqual(sitemap().map(item => item.url), commercial.map(path => new URL(path, homeUrl).href));
    assert.equal(pageMetadata('/privacidad').robots.index, false);
    process.env.POS_LEGAL_ADDRESS = 'Dirección de prueba';
    assert.equal(pageMetadata('/terminos').robots.index, false);
    process.env.POS_LEGAL_EFFECTIVE_DATE = '16 de diciembre de 2026';
    const paths = sitemap().map(item => new URL(item.url).pathname);
    assert.deepEqual(paths.sort(), [...commercial, '/cookies', '/derechos', '/privacidad', '/terminos'].sort());
    assert.ok(paths.every(path => pageMetadata(path).robots.index));
  } finally {
    keys.forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
  }
});
