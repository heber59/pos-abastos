const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  CatalogAccessDeniedError,
  CatalogRevisionConflictError,
  CatalogService,
} = require('../dist/modules/catalog/catalog-service.js');
const { Product } = require('../dist/modules/catalog/product.js');

const administrator = { role: 'administrator', businessId: 'abastos-centro' };
const configuration = {
  name: 'Naranja',
  baseUnit: 'g',
  formats: [{
    id: 'costal',
    name: 'Costal',
    kind: 'fixed',
    factorToBase: '20000',
    purchaseEnabled: true,
    saleEnabled: true,
  }],
};

test('deniega las operaciones sin administrador de un negocio antes de consultar datos', async () => {
  const unreachable = () => assert.fail('La operación denegada consultó el repositorio');
  const service = new CatalogService({
    create: unreachable,
    findById: unreachable,
    update: unreachable,
  });

  for (const principal of [null, { ...administrator, role: 'seller' }, { ...administrator, businessId: '' }]) {
    await assert.rejects(service.create(principal, configuration), CatalogAccessDeniedError);
    await assert.rejects(service.findById(principal, 'naranja'), CatalogAccessDeniedError);
    await assert.rejects(service.edit(principal, 'naranja', 1, {}), CatalogAccessDeniedError);
  }
});

test('valida la configuración y evita escribir ediciones inválidas u obsoletas', async () => {
  const product = Product.create('naranja', configuration);
  const write = () => assert.fail('La operación inválida escribió en el repositorio');
  const service = new CatalogService({
    create: write,
    findById: async () => ({ product, revision: 2 }),
    update: write,
  });
  const invalid = { formats: [{ ...configuration.formats[0], factorToBase: '0' }] };

  await assert.rejects(service.create(administrator, { ...configuration, ...invalid }), RangeError);
  await assert.rejects(service.edit(administrator, product.id, 2, invalid), RangeError);
  await assert.rejects(service.edit(administrator, product.id, 0, {}), RangeError);
  await assert.rejects(service.edit(administrator, product.id, 1, {}), CatalogRevisionConflictError);
});

test('reporta el conflicto si la revisión cambia entre la lectura y la escritura', async () => {
  const product = Product.create('naranja', configuration);
  const service = new CatalogService({
    findById: async () => ({ product, revision: 2 }),
    update: async (businessId, updated, revision) => {
      assert.equal(businessId, administrator.businessId);
      assert.equal(updated.configuration.name, 'Naranja dulce');
      assert.equal(revision, 2);
      return null;
    },
  });

  await assert.rejects(
    service.edit(administrator, product.id, 2, { name: 'Naranja dulce' }),
    CatalogRevisionConflictError,
  );
});
