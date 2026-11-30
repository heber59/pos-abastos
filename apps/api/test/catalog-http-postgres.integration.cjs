require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { NodeAdapter } = require('@nestjs/platform-node');
const { Client } = require('pg');
const { AppModule } = require('../dist/app.module.js');
const { OperationalAppModule } = require('../dist/operational-app.module.js');
const { DemoModule } = require('../dist/modules/demo/demo.module.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('el catálogo HTTP exige una sesión administrativa del negocio', async () => {
  const schema = `catalog_http_test_${randomUUID().replaceAll('-', '')}`;
  const setup = new Client({ connectionString });
  await setup.connect();
  try {
    await setup.query(`CREATE SCHEMA ${schema}`);
    try {
      await setup.query(`SET search_path TO ${schema}`);
      for (const name of [
        '001-catalog-products.sql', '006-staff-memberships.sql', '012-staff-sessions.sql',
      ]) {
        await setup.query(await readFile(join(__dirname, '../src/database/migrations', name), 'utf8'));
      }
      configureEnvironment(connectionString, schema);
      await verifySeparatedModules();
      await withApp(OperationalAppModule, (baseUrl) => verifyCatalogHttp(baseUrl, setup));
    } finally {
      await setup.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await setup.end();
  }
});

function configureEnvironment(connectionString, schema) {
  const url = new URL(connectionString);
  process.env.PGHOST = url.hostname;
  process.env.PGPORT = url.port || '5432';
  process.env.PGDATABASE = decodeURIComponent(url.pathname.slice(1));
  process.env.PGUSER = decodeURIComponent(url.username);
  process.env.PGPASSWORD = decodeURIComponent(url.password);
  process.env.PGOPTIONS = `-c search_path=${schema}`;
}

async function withApp(module, verify) {
  const app = await NestFactory.create(module, new NodeAdapter(), { logger: false });
  try {
    await app.listen(0, '127.0.0.1');
    await verify(await app.getUrl());
  } finally {
    await app.close();
  }
}

async function verifySeparatedModules() {
  await withApp(AppModule, async (base) => {
    assert.equal((await fetch(base + '/health')).status, 200);
    assert.equal((await fetch(base + '/catalogo/productos/ficticio')).status, 404);
  });
  await withApp(DemoModule, async (base) => {
    assert.equal((await fetch(base + '/demo/catalogo')).status, 200);
    assert.equal((await fetch(base + '/catalogo/productos/ficticio')).status, 404);
  });
}

async function verifyCatalogHttp(base, setup) {
  await setup.query(`INSERT INTO staff_memberships (business_id, staff_id, role, active)
    VALUES ('centro', 'usuario-01', 'administrator', true),
           ('norte', 'usuario-01', 'seller', true),
           ('norte', 'usuario-02', 'administrator', true)`);
  const sessions = new PostgresStaffSessionRepository(setup);
  const expires = new Date(Date.now() + 60000);
  const admin = await sessions.issue({ staffId: 'usuario-01' }, 'centro', expires);
  const seller = await sessions.issue({ staffId: 'usuario-01' }, 'norte', expires);
  const otherAdmin = await sessions.issue({ staffId: 'usuario-02' }, 'norte', expires);
  const endpoint = base + '/catalogo/productos';
  const request = (path, options) => fetch(endpoint + path, options);
  const authorization = ({ token }) => ({ authorization: `Bearer ${token}` });
  const write = (method, session, body) => ({
    method, headers: { ...authorization(session), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const configuration = {
    name: 'Fruta de prueba', baseUnit: 'g',
    formats: [{
      id: 'kg', name: 'Kg', kind: 'fixed', factorToBase: '1000',
      purchaseEnabled: true, saleEnabled: true,
    }],
  };

  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal((await request('/desconocido')).status, 401);
  assert.equal((await request('/desconocido', { headers: { authorization: 'Bearer invalido' } })).status, 401);
  assert.equal((await request('', write('POST', seller, configuration))).status, 403);
  assert.equal((await request('', write('POST', admin, { ...configuration, businessId: 'norte' }))).status, 400);
  assert.equal((await request('', write('POST', admin, { ...configuration, formats: [null] }))).status, 400);
  assert.equal((await request('', write('POST', admin, {
    ...configuration, formats: [{ ...configuration.formats[0], factorToBase: '0' }],
  }))).status, 400);

  const createdResponse = await request('', write('POST', admin, configuration));
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.ok(created.id);
  assert.deepEqual(created, { ...configuration, id: created.id, revision: 1 });
  const path = '/' + created.id;

  const own = await request(path, { headers: authorization(admin) });
  assert.equal(own.status, 200);
  assert.equal(own.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await own.json(), created);
  assert.equal((await request(path, {
    headers: { ...authorization(otherAdmin), 'x-business-id': 'centro', 'x-role': 'administrator' },
  })).status, 404);
  assert.equal((await request(path, write('PUT', otherAdmin, { ...configuration, revision: 1 }))).status, 404);
  assert.equal((await request('/%20', { headers: authorization(admin) })).status, 400);
  assert.equal((await request(path, write('PUT', admin, { ...configuration, revision: 0 }))).status, 400);
  const edited = await request(path, write('PUT', admin, { ...configuration, name: 'Fruta editada', revision: 1 }));
  assert.equal(edited.status, 200);
  assert.deepEqual(await edited.json(), { ...created, name: 'Fruta editada', revision: 2 });
  assert.equal((await request(path, write('PUT', admin, { ...configuration, revision: 1 }))).status, 409);
  await sessions.revoke(admin.token);
  assert.equal((await request(path, { headers: authorization(admin) })).status, 401);
}
