const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PlatformController } = require('../dist/modules/platform/platform.controller.js');
const { CashierController } = require('../dist/modules/cashier/cashier.controller.js');

test('solo el operador puede configurar la marca y caja lee el negocio de la sesión', async () => {
  const seller = 'Bearer ' + 'a'.repeat(43);
  const operator = 'Bearer pl_' + 'a'.repeat(43);
  let stored;
  const database = {
    async query(sql, [id, name, logo_reference, palette, revision]) {
      if (sql.includes('platform_operator_sessions')) return { rows: [{ login: 'operador' }] };
      if (sql.includes('FROM staff_sessions')) return { rows: [{ role: 'seller', businessId: 'uno' }] };
      if (sql.includes('platform_businesses')) return { rows: id === 'uno' ? [{}] : [] };
      assert.equal(id, 'uno');
      if (sql.startsWith('UPDATE') && revision !== stored.revision) return { rows: [] };
      if (name) stored = { name, logo_reference, palette, revision: (revision ?? 0) + 1 };
      return { rows: stored ? [stored] : [] };
    },
  };
  const platform = new PlatformController(database);
  const cashier = new CashierController(database);
  const logo = (size) => 'data:image/jpeg;base64,' + Buffer.concat([
    Buffer.from('ffd8ff', 'hex'), Buffer.alloc(size - 5), Buffer.from('ffd9', 'hex'),
  ]).toString('base64');
  const input = { name: 'Prueba', logoReference: logo(131072), palette: 'cielo', revision: 0 };
  await assert.rejects(platform.saveBranding(seller, 'uno', input), { status: 401 });
  await assert.rejects(platform.branding(seller, 'uno'), { status: 401 });
  await assert.rejects(cashier.branding(operator), { status: 401 });
  await assert.rejects(platform.saveBranding(operator, 'otro', input), { status: 404 });
  assert.equal((await cashier.branding(seller)).revision, 0);
  for (const logoReference of [logo(131073), 'data:image/png;base64,AAAA', 'https://example.org']) {
    await assert.rejects(platform.saveBranding(operator, 'uno', { ...input, logoReference }), { status: 400 });
  }
  const saved = await platform.saveBranding(operator, 'uno', input);
  assert.deepEqual(saved, { ...input, revision: 1 });
  assert.deepEqual(await cashier.branding(seller), saved);
  await platform.saveBranding(operator, 'uno', { ...saved, logoReference: null });
  assert.equal((await platform.branding(operator, 'uno')).logoReference, null);
  await assert.rejects(platform.saveBranding(operator, 'uno', saved), { status: 409 });
});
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
