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
  await withApp(OperationalAppModule, async (request, _, access) => {
    const session = await (await access('sesion', 'POST', null, { login: 'operador', password: secret })).json();
    assert.equal(session.scope, 'platform');
    assert.match(session.token, /^pl_[A-Za-z0-9_-]{43}$/);
    assert.equal((await request('sesion', 'GET', session.token)).status, 200);
    assert.equal((await access('sesion', 'GET', session.token)).status, 401);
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
    const path = 'negocios/negocio-prueba/marca';
    const logoReference = 'data:image/jpeg;base64,' + Buffer.concat([
      Buffer.from('ffd8ff', 'hex'), Buffer.alloc(131067), Buffer.from('ffd9', 'hex'),
    ]).toString('base64');
    const brand = { name: details.businessName, palette: 'mercado', revision: 0, logoReference };
    assert.equal((await request(path, 'PUT', token, brand)).status, 200);
    assert.equal((await request(path, 'PUT', token, brand)).status, 409);
    const current = await (await request(path, 'GET', token)).json();
    assert.deepEqual(current, { ...brand, revision: 1 });
    assert.equal((await request(path, 'PUT', token, { ...current, logoReference: null })).status, 200);
    const invitationToken = (index) => new URLSearchParams(new URL(sent[index].invitationUrl).hash.slice(1)).get('token');
    assert.equal((await request('negocios/negocio-prueba/reenviar', 'POST', token,
      { email: details.email, expiresAt: details.expiresAt })).status, 204);
    const accept = (key) => request('invitaciones/aceptar', 'POST', null, { token: key, login: 'admin', password: secret });
    assert.equal((await accept(invitationToken(0))).status, 400);
    const accepted = await accept(invitationToken(1));
    assert.deepEqual(await accepted.json(), { next: '/acceso' });
    assert.equal((await request('invitaciones/aceptar', 'POST', null,
      { token: invitationToken(1), login: 'otroadmin', password: secret })).status, 400);
    const revoked = await request('negocios', 'POST', token, { ...details, businessId: 'otro-negocio' });
    assert.equal(revoked.status, 201);
    assert.equal((await request('negocios/otro-negocio/revocar', 'POST', token)).status, 204);
    const list = await (await request('negocios?limit=1', 'GET', token)).json();
    assert.deepEqual(list, {
      items: [{ businessId: details.businessId, businessName: details.businessName, status: 'accepted',
        activeSellers: 0, administrators: ['admin'] }],
      nextCursor: details.businessId,
    });
    const next = await (await request('negocios?after=' + list.nextCursor, 'GET', token)).json();
    assert.equal(next.items[0].status, 'revoked');
    assert.equal(next.nextCursor, null);
    const tenant = await new PostgresStaffCredentials(database).signIn(details.businessId, 'admin', secret, new Date(Date.now() + 60000));
    assert.equal((await request('negocios', 'GET', tenant.token)).status, 401);
    const subscriptions = (query = '', auth = token) => request('suscripciones' + query, 'GET', auth);
    const subscription = (id, input, auth = token) => request('negocios/' + id + '/suscripcion', 'PUT', auth, input);
    const quote = { monthlyFeeCop: 89000, expiresOn: '9999-12-31', revision: 0 };
    assert.equal((await request('suscripciones')).status, 401);
    assert.equal((await subscriptions('', tenant.token)).status, 401);
    assert.equal((await subscription(details.businessId, quote, tenant.token)).status, 401);
    assert.equal((await subscription('unknown', quote)).status, 404);
    assert.equal((await (await subscriptions()).json()).summary.unconfigured, 2);
    for (const invalid of [{ monthlyFeeCop: -1 }, { monthlyFeeCop: 2.5 }, { monthlyFeeCop: '89000' },
      { expiresOn: '2026-02-30' }, { revision: -1 }, { extra: true }]) {
      assert.equal((await subscription(details.businessId, { ...quote, ...invalid })).status, 400);
    }
    assert.deepEqual((await Promise.all([subscription(details.businessId, quote), subscription(details.businessId, quote)]))
      .map(result => result.status).sort(), [204, 409]);
    const expiry = (await db.query("SELECT to_char((now() AT TIME ZONE 'America/Bogota')::date, 'YYYY-MM-DD') AS today")).rows[0].today;
    assert.equal((await subscription('otro-negocio', { monthlyFeeCop: 0, expiresOn: expiry, revision: 0 })).status, 204);
    const overview = await (await subscriptions('?limit=1')).json();
    assert.deepEqual(overview.summary, { total: 2, active: 2, due: 1, expired: 0, unconfigured: 0, monthlyFeeCop: '89000' });
    assert.equal(overview.items[0].status, 'active');
    assert.equal(overview.items[0].revision, 1);
    assert.equal(overview.nextCursor, details.businessId);
    const following = await (await subscriptions('?after=' + overview.nextCursor)).json();
    assert.deepEqual(following.summary, overview.summary);
    assert.equal(following.items[0].status, 'due');
    assert.equal(following.items[0].monthlyFeeCop, 0);
    const filtered = await (await subscriptions('?q=OTRO&status=due')).json();
    assert.deepEqual(filtered.summary, overview.summary);
    assert.deepEqual(filtered.items.map(item => item.businessId), ['otro-negocio']);
    assert.equal((await subscriptions('?status=wrong')).status, 400);
    assert.equal((await subscription(details.businessId, { ...quote, expiresOn: '2000-01-01', revision: 1 })).status, 204);
    assert.equal((await subscription(details.businessId, { ...quote, revision: 1 })).status, 409);
    const expired = await (await subscriptions()).json();
    assert.equal(expired.items[0].status, 'expired');
    assert.equal(expired.summary.expired, 1);
    assert.equal(expired.summary.monthlyFeeCop, '0');
    assert.equal((await db.query('SELECT updated_by FROM platform_subscriptions WHERE business_id = $1', [details.businessId])).rows[0].updated_by, 'operador');
    assert.ok(await new PostgresStaffCredentials(database).signIn(details.businessId, 'admin', secret, new Date(Date.now() + 60000)));
    assert.equal((await request('auditoria?limit=1', 'GET', token)).status, 200);
    assert.equal((await request('auditoria?businessId=negocio-prueba', 'GET', tenant.token)).status, 401);
    assert.equal((await request('sesion', 'DELETE', token)).status, 204);
    assert.equal((await request('sesion', 'GET', token)).status, 401);
  });
  await withApp(OperationalAppModule, async (request, database, access) => {
    const { token } = await (await request('sesion', 'POST', null, { login: 'operador', password: secret })).json();
    const staff = new PostgresStaffCredentials(database);
    const cli = await staff.provisionInitialAdministrator('consola', 'principal', secret);
    await staff.createSeller(cli, 'vendedor', 'Venta1!');
    const inactive = await staff.createSeller(cli, 'retirado', 'Venta2!');
    await db.query('UPDATE staff_memberships SET active = false WHERE staff_id = $1', [inactive.staffId]);
    const admin = await (await access('sesion', 'POST', null, { login: 'principal', password: secret })).json();
    const list = async () => (await (await request('negocios', 'GET', token)).json()).items;
    assert.deepEqual((await list()).find(item => item.businessId === 'consola'), {
      businessId: 'consola', businessName: 'consola', status: 'active', administrators: ['principal'], activeSellers: 1,
    });
    const input = { sourceBusinessId: 'consola', login: 'principal', businessId: 'sucursal', businessName: 'Sucursal' };
    const create = (fields = {}, auth = token) =>
      request('negocios/nuevo-con-administrador', 'POST', auth, { ...input, ...fields });
    assert.equal((await create({}, admin.token)).status, 401);
    assert.equal((await create({ role: 'seller' })).status, 400);
    assert.equal((await create({ login: 'vendedor' })).status, 404);
    assert.equal((await create({ businessId: details.businessId })).status, 409);
    assert.equal((await create({ businessId: 'otro-negocio' })).status, 409);
    assert.deepEqual((await Promise.all([create(), create()])).map(r => r.status).sort(), [201, 409]);
    assert.equal((await create({ sourceBusinessId: 'sucursal', businessId: 'tercera' })).status, 201);
    assert.deepEqual((await list()).find(item => item.businessId === 'sucursal'), {
      businessId: 'sucursal', businessName: 'Sucursal', status: 'active', administrators: ['principal'], activeSellers: 0,
    });
    const ids = [['sucursal', 'tercera']];
    for (const table of ['staff_credentials', 'business_invitations']) {
      assert.equal((await db.query(`SELECT 1 FROM ${table} WHERE business_id = ANY($1)`, ids)).rowCount, 0);
    }
    assert.equal((await db.query(
      "SELECT 1 FROM staff_memberships WHERE business_id = ANY($1) AND linked_by = 'operador' AND role = 'administrator'",
      ids,
    )).rowCount, 2);
    assert.deepEqual(await (await access('negocios', 'GET', admin.token)).json(), {
      businessId: 'consola', businesses: ['consola', 'sucursal', 'tercera'],
    });
    const switched = await (await access('negocios', 'POST', admin.token, {
      fromBusinessId: 'consola', businessId: 'tercera',
    })).json();
    const principal = await (await access('sesion', 'GET', switched.token)).json();
    assert.equal(principal.businessId, 'tercera');
    assert.equal(principal.role, 'administrator');
    const profile = async () => (await access('perfil', 'GET', switched.token)).json();
    const save = values => access('perfil', 'POST', switched.token, { name: 'Ana', ...values });
    const photo = 'data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJwAHgL/2Q==';
    const phone = '+57 300 000 0000';
    assert.equal((await profile()).photo, null);
    assert.equal((await save({ phone, photo })).status, 204);
    for (const invalid of [{ photo: photo.slice(0, -4) }, { photo: photo.replace('CAABAAED', 'CAEBAAED') },
      { photo: 'data:image/jpeg;base64,' + 'A'.repeat(75200) }, { phone: 'abcd' }, { email: 'new@example.test' },
      { photo: null }, { staffId: 'other' }]) assert.equal((await save(invalid)).status, 400);
    assert.equal((await access('perfil', 'POST', switched.token, { name: 'Ana' })).status, 204);
    assert.equal((await profile()).phone, phone);
    assert.equal((await profile()).photo, photo);
    assert.equal((await save({ phone: '', photo: '' })).status, 204);
    assert.equal((await profile()).phone, null);
    assert.equal((await profile()).photo, null);
    assert.equal((await (await access('perfil', 'GET', switched.token)).json()).name, 'Ana');
    const { sendReset } = require('../dist/modules/staff/staff-profile.js');
    let key;
    const send = async (email, subject, text) => {
      assert.equal(email, 'ana@example.test');
      key = /#token=([A-Za-z0-9_-]+)/.exec(text)[1];
    };
    await assert.rejects(sendReset(database, principal, 'wrong', 'ana@example.test', send));
    await sendReset(database, principal, secret, 'ana@example.test', send);
    const password = randomUUID();
    const change = () => access('clave', 'POST', null, { token: key, password });
    await db.query("UPDATE staff_credentials SET reset_until=now() WHERE login='principal'");
    assert.equal((await change()).status, 400);
    await sendReset(database, principal, secret, 'ana@example.test', send);
    assert.deepEqual((await Promise.all([change(), change()])).map(r => r.status).sort(), [204, 400]);
    assert.equal((await access('sesion', 'GET', switched.token)).status, 401);
    const renewed = await (await access('sesion', 'POST', null, { login: 'principal', password })).json();
    assert.equal((await (await access('perfil', 'GET', renewed.token)).json()).email, 'ana@example.test');
  });
}

async function withApp(module, verify) {
  const app = await NestFactory.create(module, new NodeAdapter(), { logger: false });
  app.useBodyParser('json', { limit: 192 * 1024 });
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const request = (scope) => (path, method = 'GET', token, body) => fetch(base + '/' + scope + '/' + path, {
      method,
      headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    await verify(request('plataforma'), app.get(PostgresConnection), request('acceso'));
  } finally {
    await app.close();
  }
}
