require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Module } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { NodeAdapter } = require('@nestjs/platform-node');
const { Client } = require('pg');
const { PostgresConnection } = require('../dist/database/postgres-connection.js');
const {
  PlatformController, PLATFORM_DELIVERY, PLATFORM_WEB_BASE,
} = require('../dist/modules/platform/platform.controller.js');
const { PostgresPlatformOperator } = require('../dist/modules/platform/postgres-platform-operator.js');
const { PostgresStaffCredentials } = require('../dist/modules/staff/postgres-staff-credentials.js');
const { OperationalAppModule } = require('../dist/operational-app.module.js');

const connectionString = process.env.POS_TEST_DATABASE_URL;
assert.ok(connectionString, 'Indica una base descartable en POS_TEST_DATABASE_URL');

test('la API separa sesiones de plataforma y acepta invitaciones sin revelar secretos', async () => {
  const schema = `platform_http_${randomUUID().replaceAll('-', '')}`;
  const db = new Client({ connectionString });
  await db.connect();
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    try {
      await db.query(`SET search_path TO ${schema}`);
      const migrationDir = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(migrationDir)).filter((file) => file.endsWith('.sql')).sort()) {
        await db.query(await readFile(join(migrationDir, name), 'utf8'));
      }
      const url = new URL(connectionString);
      Object.assign(process.env, {
        PGHOST: url.hostname, PGPORT: url.port || '5432', PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
        PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
        PGOPTIONS: `-c search_path=${schema}`, POS_PLATFORM_WEB_BASE: 'https://pos.example.test',
      });
      await verifyHttp(db);
    } finally {
      await db.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  } finally {
    await db.end();
  }
});

async function verifyHttp(db) {
  const secret = randomUUID();
  const sent = [];
  assert.equal(await new PostgresPlatformOperator(db).bootstrap('operador', secret), true);
  class TestModule {}
  Module({
    controllers: [PlatformController],
    providers: [
      PostgresConnection,
      { provide: PLATFORM_WEB_BASE, useValue: 'https://pos.example.test' },
      { provide: PLATFORM_DELIVERY, useValue: { async deliver(value) { sent.push(value); } } },
    ],
  })(TestModule);

  const details = { businessId: 'negocio-prueba', businessName: 'Negocio de prueba', email: 'admin@example.test',
    expiresAt: new Date(Date.now() + 60000).toISOString() };
  await withApp(OperationalAppModule, async (request) => {
    const session = await (await request('sesion', 'POST', null, { login: 'operador', password: secret })).json();
    assert.equal((await request('negocios', 'POST', session.token, details)).status, 503);
    assert.equal((await db.query('SELECT 1 FROM platform_businesses')).rowCount, 0);
  });
  await withApp(TestModule, async (request, database) => {
    assert.equal((await request('negocios')).status, 401);
    const login = await request('sesion', 'POST', null, { login: 'operador', password: secret });
    assert.equal(login.headers.get('cache-control'), 'no-store');
    const { token } = await login.json();
    const invitation = await request('negocios', 'POST', token, details);
    assert.equal(invitation.status, 201);
    assert.deepEqual(await invitation.json(), { businessId: 'negocio-prueba' });
    const invitationToken = (index) => new URLSearchParams(new URL(sent[index].invitationUrl).hash.slice(1)).get('token');
    assert.equal((await request('negocios/negocio-prueba/reenviar', 'POST', token,
      { email: details.email, expiresAt: details.expiresAt })).status, 204);
    const accept = (key) => request('invitaciones/aceptar', 'POST', null, { token: key, login: 'admin', password: secret });
    assert.equal((await accept(invitationToken(0))).status, 400);
    const accepted = await accept(invitationToken(1));
    assert.deepEqual(await accepted.json(), { next: '/acceso' });
    const revoked = await request('negocios', 'POST', token, { ...details, businessId: 'otro-negocio' });
    assert.equal(revoked.status, 201);
    assert.equal((await request('negocios/otro-negocio/revocar', 'POST', token)).status, 204);
    const list = await (await request('negocios?limit=1', 'GET', token)).json();
    assert.deepEqual(list, { items: [{ businessId: details.businessId, businessName: details.businessName, status: 'accepted' }], nextCursor: details.businessId });
    const next = await (await request('negocios?after=' + list.nextCursor, 'GET', token)).json();
    assert.equal(next.items[0].status, 'revoked');
    assert.equal(next.nextCursor, null);
    const tenant = await new PostgresStaffCredentials(database).signIn(details.businessId, 'admin', secret, new Date(Date.now() + 60000));
    assert.equal((await request('negocios', 'GET', tenant.token)).status, 401);
    assert.equal((await request('auditoria?limit=1', 'GET', token)).status, 200);
    assert.equal((await request('auditoria?businessId=negocio-prueba', 'GET', tenant.token)).status, 401);
    assert.equal((await request('sesion', 'DELETE', token)).status, 204);
    assert.equal((await request('sesion', 'GET', token)).status, 401);
  });
}

async function withApp(module, verify) {
  const app = await NestFactory.create(module, new NodeAdapter(), { logger: false });
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const request = (path, method = 'GET', token, body) => fetch(base + '/plataforma/' + path, {
      method,
      headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    await verify(request, app.get(PostgresConnection));
  } finally {
    await app.close();
  }
}
