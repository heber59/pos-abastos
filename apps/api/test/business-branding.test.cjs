const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createBusinessBranding } = require('../dist/modules/business/business-branding.js');
const {
  BusinessBrandingAccessDeniedError, BusinessBrandingService,
} = require('../dist/modules/business/business-branding-service.js');

test('la marca valida el nombre y la paleta y conserva el logo como referencia opaca', () => {
  assert.deepEqual(createBusinessBranding({ name: ' Abastos de prueba ' }), {
    name: 'Abastos de prueba', logoReference: null, palette: 'neutral',
  });
  for (const palette of ['neutral', 'mercado', 'cielo', 'startup']) {
    const input = { name: 'Abastos', logoReference: 'logo:catalogo-ficticio', palette, mode: 'dark' };
    assert.deepEqual(createBusinessBranding(input), {
      name: input.name, logoReference: input.logoReference, palette,
    });
  }
  assert.throws(() => createBusinessBranding({ name: ' ' }), RangeError);
  assert.throws(() => createBusinessBranding({ name: 'Abastos', palette: 'dark' }), RangeError);
  assert.throws(() => createBusinessBranding({ name: 'Abastos', logoReference: ' ' }), RangeError);
});

test('sin principal o sin rol permitido, el servicio no consulta ni modifica datos', async () => {
  const noQuery = () => assert.fail('Una operación sin permiso consultó el repositorio');
  const service = new BusinessBrandingService({ create: noQuery, findByBusiness: noQuery, replace: noQuery });
  const seller = { businessId: 'negocio-a', role: 'seller' };
  const unknown = { businessId: 'negocio-a', role: 'guest' };
  const input = { name: 'Marca' };

  await assert.rejects(service.read(null), BusinessBrandingAccessDeniedError);
  await assert.rejects(service.read(unknown), BusinessBrandingAccessDeniedError);
  for (const principal of [null, seller, unknown]) {
    await assert.rejects(service.create(principal, input), BusinessBrandingAccessDeniedError);
    await assert.rejects(service.replace(principal, 1, input), BusinessBrandingAccessDeniedError);
  }
});
