const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Client, Pool } = require('pg');
const { CatalogService } = require('../dist/modules/catalog/catalog-service.js');
const { Product } = require('../dist/modules/catalog/product.js');
const { PostgresProductRepository } = require('../dist/modules/catalog/postgres-product-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('repositorio y servicio de catálogo conservan formatos, separan negocios y controlan revisiones', async () => {
  const schema = `catalog_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      const migration = await readFile(
        join(__dirname, '../src/database/migrations/001-catalog-products.sql'),
        'utf8',
      );
      await setup.query(migration);
      await setup.query(`INSERT INTO catalog_products (business_id, product_id, name, base_unit, formats)
        VALUES ('legado', 'limon-a', 'Limón', 'g', '[]'), ('legado', 'limon-b', 'Limón', 'g', '[]')`);
      const directory = join(__dirname, '../src/database/migrations');
      for (const file of (await readdir(directory)).filter(f => f.endsWith('.sql') && !f.startsWith('001-')).sort()) {
        await setup.query(await readFile(join(directory, file), 'utf8'));
      }

      const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
      try {
        const repository = new PostgresProductRepository(pool);
        await verifyCatalog(repository);
        await verifyCatalogService(new CatalogService(repository));
        await verifyProductNameUniqueness(repository);
      } finally {
        await pool.end();
      }
    } finally {
      await setup.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await setup.end();
  }
});

async function verifyProductNameUniqueness(repository) {
  const product = (id, name) => Product.create(id, { name, baseUnit: 'g', formats: [] });
  const duplicateError = { code: '23505', constraint: 'catalog_product_names_unique' };
  const coded = product('pera', 'Pera').edit({ code: ' 001-A ' });
  await repository.create('legado', coded);
  const saved = await repository.findById('legado', 'pera');
  assert.equal(saved.product.configuration.code, '001-A');
  await repository.update('legado', saved.product.edit({ code: '' }), saved.revision);
  assert.equal((await repository.findById('legado', 'pera')).product.configuration.code, undefined);
  const legacy = product('limon-a', 'Limón');
  assert.deepEqual(await repository.update('legado', legacy, 1), { product: legacy, revision: 2 });
  assert.equal((await repository.findById('legado', 'limon-b')).product.configuration.name, 'Limón');
  await assert.rejects(repository.create('legado', product('limon-c', 'Limón')), duplicateError);
  await repository.create('otro-negocio', product('limon-c', 'Limón'));
  await repository.create('legado', product('limon-minuscula', 'limón'));

  const attempts = await Promise.allSettled([
    repository.create('legado', product('mandarina-a', 'Mandarina')),
    repository.create('legado', product('mandarina-b', 'Mandarina')),
  ]);
  assert.equal(attempts.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.deepEqual(attempts.filter(({ status }) => status === 'rejected').map(({ reason }) => ({
    code: reason.code, constraint: reason.constraint,
  })), [duplicateError]);
  await assert.rejects(repository.update('legado', legacy.edit({ name: 'Mandarina' }), 2), duplicateError);
  await repository.update('legado', legacy.edit({ name: 'Limón criollo' }), 2);
  await repository.update('legado', product('limon-b', 'Limón mandarino'), 1);
  await repository.create('legado', product('limon-nuevo', 'Limón'));
}

async function verifyCatalog(repository) {
  const formats = [
    {
      id: 'costal',
      name: 'Costal',
      kind: 'fixed',
      factorToBase: '20000.125000000000000001',
      saleEnabled: true,
    },
    {
      id: 'lona',
      name: 'Lona',
      kind: 'variable-weight',
      saleEnabled: false,
    },
  ];
  const initial = Product.create('naranja', { name: 'Naranja', baseUnit: 'g', formats });
  const businessA = 'abastos-centro';
  const businessB = 'abastos-norte';

  assert.equal(await repository.findById(businessA, initial.id), null);
  const created = await repository.create(businessA, initial);
  assert.deepEqual(created, { product: initial, revision: 1 });
  assert.deepEqual(await repository.findById(businessA, initial.id), created);
  assert.equal(await repository.findById(businessB, initial.id), null);
  assert.equal(await repository.update(businessB, initial, 1), null);
  await assert.rejects(repository.create(businessA, initial), { code: '23505' });

  const otherBusinessProduct = initial.edit({ name: 'Naranja de otro negocio' });
  await repository.create(businessB, otherBusinessProduct);

  const revised = initial.edit({
    name: "Naranja d'Abastos",
    formats: [{ ...formats[0], factorToBase: '22500.125000000000000001' }],
  });
  const competing = initial.edit({ name: 'Nombre alternativo' });
  const attempts = await Promise.all([
    repository.update(businessA, revised, 1),
    repository.update(businessA, competing, 1),
  ]);
  const winner = attempts.find(Boolean);
  assert.ok(winner);
  assert.equal(attempts.filter(Boolean).length, 1);
  assert.equal(winner.revision, 2);
  assert.deepEqual(await repository.findById(businessA, initial.id), winner);
  assert.equal(await repository.update(businessA, initial, 1), null);

  const confirmed = await repository.update(businessA, revised, 2);
  assert.deepEqual(confirmed, { product: revised, revision: 3 });
  const reloaded = await repository.findById(businessA, initial.id);
  assert.deepEqual(reloaded, confirmed);
  assert.equal(reloaded.product.captureMovement({
    operation: 'sale',
    formatId: 'costal',
    quantity: '2',
  }).normalizedQuantity, '45000.250000000000000002');
  assert.deepEqual(await repository.findById(businessB, initial.id), {
    product: otherBusinessProduct,
    revision: 1,
  });
}

async function verifyCatalogService(service) {
  const administrator = { role: 'administrator', businessId: 'abastos-centro' };
  const otherBusiness = { ...administrator, businessId: 'abastos-norte' };
  const configuration = {
    name: 'Naranja',
    baseUnit: 'g',
    formats: [{
      id: 'costal',
      name: 'Costal',
      kind: 'fixed',
      factorToBase: '20000.125000000000000001',
      saleEnabled: true,
    }],
  };

  const created = await service.create(administrator, configuration);
  assert.equal(created.revision, 1);
  assert.deepEqual(created.product.configuration, configuration);
  const productId = created.product.id;
  assert.deepEqual(await service.findById(administrator, productId), created);
  assert.equal(await service.findById(otherBusiness, productId), null);
  assert.equal(await service.edit(otherBusiness, productId, 1, { name: 'Otro nombre' }), null);

  const edited = await service.edit(administrator, productId, 1, { name: 'Naranja dulce' });
  assert.deepEqual(edited.product.configuration, { ...configuration, name: 'Naranja dulce' });
  assert.equal(edited.revision, 2);
  assert.deepEqual(await service.findById(administrator, productId), edited);
}
