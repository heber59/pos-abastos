require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { NodeAdapter } = require('@nestjs/platform-node');
const { Client, Pool } = require('pg');
const { AppModule } = require('../dist/app.module.js');
const { OperationalAppModule } = require('../dist/operational-app.module.js');
const { CashierController } = require('../dist/modules/cashier/cashier.controller.js');
const { TransferPhotoRetention } = require('../dist/modules/cashier/transfer-photo-retention.js');
const { DemoModule } = require('../dist/modules/demo/demo.module.js');
const { PostgresStaffCredentials } = require('../dist/modules/staff/postgres-staff-credentials.js');
const { AccessAuditDeniedError, PostgresAccessAudit } = require('../dist/modules/platform/postgres-access-audit.js');
const { PlatformAccessService } = require('../dist/modules/platform/platform-access-service.js');
const { PostgresPlatformOperator } = require('../dist/modules/platform/postgres-platform-operator.js');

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
      const migrationDir = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(migrationDir)).filter((file) => file.endsWith('.sql')).sort()) {
        await setup.query(await readFile(join(migrationDir, name), 'utf8'));
      }
      configureEnvironment(connectionString, schema);
      await verifySeparatedModules();
      const provisioning = new Pool();
      try {
        await withApp(OperationalAppModule, (baseUrl) => verifyCatalogHttp(baseUrl, provisioning));
      } finally {
        await provisioning.end();
      }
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
    app.useBodyParser('json', { limit: 192 * 1024 });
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
    assert.equal((await fetch(base + '/acceso/sesion')).status, 404);
  });
  await withApp(DemoModule, async (base) => {
    assert.equal((await fetch(base + '/demo/catalogo')).status, 200);
    assert.equal((await fetch(base + '/catalogo/productos/ficticio')).status, 404);
    assert.equal((await fetch(base + '/acceso/sesion')).status, 404);
  });
}

async function verifyCatalogHttp(base, pool) {
  const credentials = new PostgresStaffCredentials(pool);
  const secret = randomUUID();
  const sellerSecret = 'Caja1!' + randomUUID();
  const seeded = await credentials.provisionInitialAdministrator('centro', 'administrador', secret);
  await credentials.provisionInitialAdministrator('norte', 'admin-norte', secret);

  const post = (path, body, authorization = {}) => fetch(base + path, {
    method: 'POST', headers: { ...authorization, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const login = (businessId, login, password) => post('/acceso/sesion', { businessId, login, password });
  const denied = await login('centro', 'inexistente', secret);
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get('cache-control'), 'no-store');
  const deniedBody = await denied.json();
  const wrong = await login('centro', 'administrador', randomUUID());
  assert.equal(wrong.status, 401);
  assert.deepEqual(await wrong.json(), deniedBody);
  const authorized = await login('centro', 'ADMINISTRADOR', secret);
  assert.equal(authorized.status, 200);
  assert.equal(authorized.headers.get('cache-control'), 'no-store');
  const admin = await authorized.json();
  assert.deepEqual(Object.keys(admin).sort(), ['expiresAt', 'token']);
  const ttl = Date.parse(admin.expiresAt) - Date.now();
  assert.ok(ttl > 7 * 60 * 60 * 1000 && ttl <= 8 * 60 * 60 * 1000);
  const otherAdmin = await (await login('norte', 'admin-norte', secret)).json();
  const endpoint = base + '/catalogo/productos';
  const request = (path, options) => fetch(endpoint + path, options);
  const authorization = ({ token }) => ({ authorization: `Bearer ${token}` });
  const session = (account) => fetch(base + '/acceso/sesion', { headers: authorization(account) });
  const adminPrincipal = await session(admin);
  assert.equal(adminPrincipal.status, 200);
  assert.deepEqual(await adminPrincipal.json(), {
    businessId: 'centro', staffId: seeded.staffId, role: 'administrator',
  });
  const sellerFields = { login: 'mostrador', password: sellerSecret };
  assert.equal((await post('/acceso/vendedores', sellerFields)).status, 401);
  assert.equal((await post('/acceso/vendedores', { ...sellerFields, role: 'administrator' }, authorization(admin))).status, 400);
  assert.equal((await post('/acceso/vendedores', { ...sellerFields, businessId: 'norte' }, authorization(admin))).status, 400);
  const createdSeller = await post('/acceso/vendedores', sellerFields, authorization(admin));
  assert.equal(createdSeller.status, 201);
  const record = await createdSeller.json();
  assert.deepEqual(record, { businessId: 'centro', staffId: record.staffId, role: 'seller', login: 'mostrador' });
  const seller = await (await login('centro', 'mostrador', sellerSecret)).json();
  assert.equal((await session(seller)).status, 200);
  assert.equal((await login('norte', 'mostrador', sellerSecret)).status, 401);
  const operator = await verifyAccessAudit(pool, admin.token, seeded.staffId);
  assert.equal((await post('/plataforma/negocios/norte/vincular',
    { sourceBusinessId: 'centro', login: 'mostrador', role: 'administrator' }, authorization(operator))).status, 400);
  const automatic = await (await login(undefined, 'administrador', secret)).json();
  assert.equal((await session(automatic)).status, 200);
  assert.equal((await post('/acceso/vendedores', sellerFields, authorization(otherAdmin))).status, 409);
  const automaticSeller = await login(undefined, ' MOSTRADOR ', sellerSecret);
  assert.equal(automaticSeller.status, 200);
  assert.deepEqual(await (await session(await automaticSeller.json())).json(), {
    businessId: 'centro', staffId: record.staffId, role: 'seller',
  });
  assert.equal((await post('/acceso/vendedores', sellerFields, authorization(seller))).status, 403);
  const duplicateSeller = await post('/acceso/vendedores', sellerFields, authorization(admin));
  assert.equal(duplicateSeller.status, 409);
  const write = (method, session, body) => ({
    method, headers: { ...authorization(session), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const configuration = {
    name: 'Fruta de prueba', baseUnit: 'g',
    formats: [{
      id: 'kg', name: 'Kg', kind: 'fixed', factorToBase: '1000',
      saleEnabled: true,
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
  const duplicateName = await request('', write('POST', admin, configuration));
  assert.equal(duplicateName.status, 409);
  assert.equal((await duplicateName.json()).message, 'Ya existe un producto con ese nombre.');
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
  await verifyCashier(base, write, authorization, { admin, seller, otherAdmin }, created.id, pool);
  const revision = (await (await request(path, { headers: authorization(admin) })).json()).revision;
  const blocked = await request(path, write('DELETE', admin, { revision }));
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).message, /stock/);
  const spare = await (await request('', write('POST', admin, { ...configuration, name: 'Temporal' }))).json();
  const sparePath = '/' + spare.id;
  const removeProduct = (user, revision) => request(sparePath, write('DELETE', user, { revision }));
  assert.equal((await removeProduct(seller, 1)).status, 403);
  assert.equal((await removeProduct(otherAdmin, 1)).status, 404);
  assert.equal((await removeProduct(admin, 9)).status, 409);
  const attempts = await Promise.all([removeProduct(admin, 1), removeProduct(admin, 1)]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
  assert.equal((await request(sparePath, { headers: authorization(admin) })).status, 404);
  const stock = async () => (await (await fetch(base + '/caja/productos', { headers: authorization(admin) })).json())
    .some(p => p.id === spare.id);
  assert.equal(await stock(), false);
  assert.equal((await request(sparePath + '/restaurar', write('POST', seller, {revision: 2}))).status, 403);
  assert.equal((await request(sparePath + '/restaurar', write('POST', admin, {revision: 2}))).status, 201);
  assert.equal(await stock(), true);
  const changes = await pool.query(
    "SELECT detail FROM business_audit WHERE product_id=$1 AND kind='producto' ORDER BY event_id", [spare.id]);
  assert.deepEqual(changes.rows.slice(1).map(r => r.detail), ['Eliminó del catálogo · Temporal','Restauró en el catálogo · Temporal']);
  const sellers = base + '/acceso/vendedores';
  const pageOf = path => fetch(base + path, { headers: authorization(admin) });
  assert.equal((await (await pageOf('/acceso/vendedores?pagina=1')).json()).pages, 1);
  assert.equal((await pageOf('/acceso/vendedores?pagina=0')).status, 400);
  const sellerUrl = sellers + '/' + record.staffId;
  const listSellers = (account) => fetch(sellers, { headers: authorization(account) });
  assert.equal((await listSellers(seller)).status, 403);
  assert.deepEqual(await (await listSellers(otherAdmin)).json(), { sellers: [], next: null });
  assert.deepEqual(await (await listSellers(admin)).json(), {
    sellers: [{ staffId: record.staffId, login: 'mostrador', active: true, permissions: ['sales', 'customers', 'stock'] }],
    next: null,
  });
  const permitted = async (area, url, denied) => {
    assert.equal((await fetch(sellerUrl, write('PUT', admin, { permissions: [area] }))).status, 204);
    const get = path => fetch(base + path, { headers: authorization(seller) });
    assert.equal((await get(url)).status, 200, area + ' ' + url);
    assert.equal((await get(denied)).status, 403, area + ' ' + denied);
  };
  await permitted('products', '/catalogo/productos', '/caja/medios-pago');
  await permitted('inventory', '/prestamos/proveedores', '/catalogo/productos');
  await permitted('suppliers', '/prestamos/proveedores', '/caja/productos');
  await permitted('payments', '/caja/medios-pago', '/caja/ventas');
  await permitted('summary', '/caja/resumen-ventas', '/auditoria');
  await permitted('history', '/auditoria', '/caja/resumen-ventas');
  await permitted('returns', '/auditoria?tipo=venta', '/auditoria');
  await permitted('loans', '/prestamos?direction=lent', '/prestamos?direction=received');
  await permitted('payables', '/prestamos?direction=received', '/prestamos?direction=lent');
  await permitted('profiles', '/acceso/vendedores', '/caja/resumen-ventas');
  await permitted('transfers', '/caja/traslados/disponible', '/caja/resumen-ventas');
  const permissions = { active: true, permissions: ['stock'] };
  assert.equal((await fetch(sellerUrl, write('PUT', otherAdmin, permissions))).status, 404);
  assert.equal((await fetch(sellerUrl, write('PUT', seller, permissions))).status, 403);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, { ...permissions, permissions: ['administrator'] }))).status, 400);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, permissions))).status, 204);
  assert.deepEqual((await (await session(seller)).json()).permissions, ['stock']);
  const sellerGet = (path) => fetch(base + '/caja/' + path, { headers: authorization(seller) });
  assert.equal((await sellerGet('entradas-stock')).status, 200);
  assert.equal((await sellerGet('productos')).status, 200);
  assert.equal((await sellerGet('medios-pago')).status, 403);
  assert.equal((await sellerGet('clientes')).status, 403);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, { active: true, permissions: ['sales'] }))).status, 204);
  const limitedCustomer = await post('/caja/clientes', {
    name: 'Ficha para buscar', documentNumber: '002', email: 'ficha@example.test',
  }, authorization(admin));
  assert.equal(limitedCustomer.status, 201);
  const { id: customerId } = await limitedCustomer.json();
  const directory = await (await pageOf('/caja/clientes?pagina=1')).json();
  assert.ok(directory.pages >= 1 && directory.customers.length <= 5);
  assert.equal((await pageOf('/caja/clientes?pagina=2&after=uno')).status, 400);
  assert.deepEqual(await (await sellerGet('clientes?documentNumber=002')).json(), [{ id: customerId, name: 'Ficha para buscar' }]);
  assert.equal((await sellerGet('clientes')).status, 403);
  assert.equal((await sellerGet('clientes/' + customerId)).status, 403);
  assert.equal((await post('/caja/clientes', { name: 'Otra ficha', documentNumber: '003', email: 'otra@example.test' }, authorization(seller))).status, 403);
  assert.equal((await sellerGet('entradas-stock')).status, 403);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, { ...permissions, active: false }))).status, 204);
  assert.equal((await session(seller)).status, 401);
  assert.equal((await login('centro', 'mostrador', sellerSecret)).status, 401);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, permissions))).status, 204);
  assert.equal((await session(seller)).status, 401);
  const renewed = await login('centro', 'mostrador', sellerSecret);
  assert.equal(renewed.status, 200);
  const renewedSeller = await renewed.json();
  const remove = (account) => fetch(sellerUrl, { method: 'DELETE', headers: authorization(account) });
  assert.equal((await remove(renewedSeller)).status, 403);
  assert.equal((await remove(otherAdmin)).status, 404);
  assert.equal((await remove(admin)).status, 204);
  assert.deepEqual(await (await listSellers(admin)).json(), { sellers: [], next: null });
  assert.equal((await session(renewedSeller)).status, 401);
  assert.equal((await fetch(sellerUrl, write('PUT', admin, { permissions: ['sales'] }))).status, 404);
  assert.equal((await login('centro', 'mostrador', sellerSecret)).status, 401);
  const link = account => post('/plataforma/negocios/norte/vincular',
    { sourceBusinessId: 'centro', login: 'administrador', role: 'seller' }, authorization(account));
  const change = () => post('/acceso/negocios', { fromBusinessId: 'centro', businessId: 'norte' }, authorization(automatic));
  assert.equal((await link(admin)).status, 401);
  assert.equal((await change()).status, 403);
  assert.equal((await link(operator)).status, 201);
  assert.equal((await link(operator)).status, 409);
  const choices = await fetch(base + '/acceso/negocios', { headers: authorization(automatic) });
  assert.deepEqual(await choices.json(), { businessId: 'centro', businesses: ['centro', 'norte'] });
  const switched = await (await change()).json();
  assert.equal(switched.expiresAt, automatic.expiresAt);
  assert.equal((await session(automatic)).status, 401);
  const target = await (await session(switched)).json();
  assert.equal(target.role, 'seller');
  assert.equal(target.businessId, 'norte');
  assert.equal((await listSellers(switched)).status, 403);
  assert.equal((await login('', 'administrador', secret)).status, 200);
  assert.equal((await login('norte', 'administrador', secret)).status, 200);
  await pool.query('UPDATE staff_memberships SET active=false WHERE business_id=$1 AND staff_id=$2',
    ['norte', target.staffId]);
  assert.equal((await session(switched)).status, 401);
  const logout = await fetch(base + '/acceso/sesion', { method: 'DELETE', headers: authorization(admin) });
  assert.equal(logout.status, 204);
  assert.equal((await session(admin)).status, 401);
  assert.equal((await request(path, { headers: authorization(admin) })).status, 401);
  for (let attempt = 0; attempt < 4; attempt++) {
    assert.equal((await login('centro', ' INEXISTENTE ', secret)).status, 401);
  }
  assert.equal((await login('centro', 'inexistente', secret)).status, 429);
}

async function verifyAccessAudit(pool, staffToken, staffId) {
  const operator = new PostgresPlatformOperator(pool);
  const platformAccess = new PlatformAccessService(pool);
  const password = randomUUID();
  const expiresAt = new Date(Date.now() + 60_000);
  assert.equal(await operator.bootstrap('operador-auditoria', password), true);
  assert.equal(await platformAccess.signIn('operador-auditoria', randomUUID(), expiresAt), null);
  const session = await platformAccess.signIn('operador-auditoria', password, expiresAt);
  const audit = new PostgresAccessAudit(pool, operator);
  await assert.rejects(audit.read(staffToken), AccessAuditDeniedError);
  await assert.rejects(audit.read(session.token, { before: '9223372036854775808' }), RangeError);
  await assert.rejects(audit.read(session.token, { limit: 101 }), RangeError);

  const center = await audit.read(session.token, { businessId: 'centro', limit: 1 });
  const previous = await audit.read(session.token, { businessId: 'centro', limit: 1, before: center.nextCursor });
  assert.equal(center.events.length, 1);
  assert.equal(previous.events[0].staffId, staffId);
  assert.equal(previous.nextCursor, null);
  assert.notEqual(center.events[0].id, previous.events[0].id);
  const north = await audit.read(session.token, { businessId: 'norte' });
  assert.equal(north.events.length, 1);
  assert.equal(north.events[0].businessId, 'norte');
  assert.deepEqual((await audit.read(session.token, { businessId: 'ausente' })).events, []);

  const { events } = await audit.read(session.token);
  assert.equal(events.length, 8);
  assert.deepEqual(events.slice(0, 2).map(({ actorKind, outcome }) => [actorKind, outcome]), [
    ['platform', 'granted'], ['platform', 'denied'],
  ]);
  assert.ok(events.every(({ action, resource, occurredAt }) =>
    action === 'sign-in' && resource === 'session' && /Z$/.test(occurredAt)));
  assert.ok(events.filter(({ outcome }) => outcome === 'denied').every(({ staffId, businessId }) =>
    staffId === null && businessId === null));
  const report = JSON.stringify(events);
  assert.equal(report.includes(staffToken), false);
  assert.equal(report.includes(session.token), false);
  assert.equal(report.includes(password), false);
  assert.equal(report.includes('operador-auditoria'), false);
  for (const query of ['UPDATE access_audit SET outcome = outcome', 'DELETE FROM access_audit', 'TRUNCATE access_audit']) {
    await assert.rejects(pool.query(query), { code: '55000' });
  }

  const { rows: [{ count }] } = await pool.query('SELECT count(*) FROM platform_operator_sessions');
  await pool.query(`CREATE FUNCTION reject_test_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'Fallo de auditoría simulado' USING ERRCODE = '55000'; END; $$;
    CREATE TRIGGER reject_test_audit BEFORE INSERT ON access_audit
    FOR EACH STATEMENT EXECUTE FUNCTION reject_test_audit();`);
  try {
    await assert.rejects(platformAccess.signIn('operador-auditoria', password, expiresAt), { code: '55000' });
    assert.equal((await pool.query('SELECT count(*) FROM platform_operator_sessions')).rows[0].count, count);
  } finally {
    await pool.query('DROP TRIGGER reject_test_audit ON access_audit; DROP FUNCTION reject_test_audit()');
  }
  await operator.revoke(session.token);
  await assert.rejects(audit.read(session.token), AccessAuditDeniedError);
  return platformAccess.signIn('operador-auditoria', password, expiresAt);
}

async function verifyCashier(base, write, authorization, { admin, seller, otherAdmin }, productId, pool) {
  const get = (path, account) => fetch(base + '/caja/' + path, {
    headers: account ? authorization(account) : {},
  });
  const post = (path, account, payload) => fetch(base + '/caja/' + path, write('POST', account, payload));
  const purchase = {
    purchaseId: 'operacion-compra', date: '2026-12-01', paidAmount: '20000',
    lines: [{ productId, unit: 'kg', quantity: '10', lineCost: '20000' }],
  };
  assert.equal((await get('productos')).status, 401);
  assert.deepEqual(await (await get('productos', otherAdmin)).json(), []);
  assert.equal((await post('compras', seller, purchase)).status, 403);
  assert.equal((await post('compras', otherAdmin, purchase)).status, 400);
  assert.equal((await post('compras', admin, { ...purchase, businessId: 'norte' })).status, 400);
  assert.equal((await post('compras', admin, { ...purchase, lines: [{ ...purchase.lines[0], formatId: 'kg' }] })).status, 400);
  assert.equal((await post('compras', admin, purchase)).status, 201);
  assert.equal((await post('compras', admin, purchase)).status, 409);
  assert.equal((await get('compras/operacion-compra', admin)).status, 200);
  assert.equal((await get('compras/operacion-compra', otherAdmin)).status, 404);
  const stock = await (await get('productos', seller)).json();
  assert.equal(stock[0].id, productId);
  assert.equal(stock[0].baseUnit, 'g');
  assert.equal(stock[0].quantity, '10000');

  assert.equal((await post('clientes', seller, { name: 'Comprador', documentNumber: 1 })).status, 400);
  const profile = { name: 'Comprador', documentNumber: '001Ab', email: 'comprador@example.test' };
  assert.equal((await post('clientes', seller, { ...profile, documentNumber: '001-A' })).status, 400);
  assert.equal((await post('clientes', seller, { ...profile, documentNumber: 'SinCorreo', email: '' })).status, 201);
  const created = await post('clientes', seller, profile);
  assert.equal(created.status, 201);
  const customer = await created.json();
  assert.deepEqual(await (await get('clientes?documentNumber=001Ab', admin)).json(), [customer]);
  assert.deepEqual(await (await get('clientes?documentNumber=001Ab', otherAdmin)).json(), []);
  assert.equal((await get('clientes/' + customer.id, otherAdmin)).status, 404);
  assert.deepEqual(await (await get('clientes/' + customer.id, seller)).json(), customer);
  const customerUrl = base + '/caja/clientes/' + customer.id;
  assert.equal((await fetch(customerUrl, write('PUT', seller, profile))).status, 403);
  assert.equal((await fetch(customerUrl, write('PUT', otherAdmin, profile))).status, 404);
  assert.equal((await fetch(customerUrl, write('PUT', admin, { ...profile, documentNumber: 'Ñandú', contact: 'Contacto de prueba' }))).status, 200);
  assert.equal((await (await get('clientes?documentNumber=Ñandú', admin)).json())[0].id, customer.id);
  await pool.query('UPDATE customers SET email = NULL WHERE customer_id = $1', [customer.id]);

  const sale = {
    saleId: 'venta-reintentable', customerId: customer.id,
    lines: [{ productId, formatId: 'kg', quantity: '2.5', totalPrice: '5000' }],
  };
  assert.deepEqual(await (await get('efectivo', seller)).json(), { available: false });
  assert.equal((await post('ventas', seller, sale)).status, 409);
  assert.equal((await post('efectivo', seller, {})).status, 403);
  const configured = await post('efectivo', admin, {});
  assert.equal(configured.status, 201);
  const effective = await configured.json();
  assert.equal(effective.method.id, 'efectivo');
  assert.equal(effective.destination.active, true);
  assert.deepEqual(await (await get('efectivo', seller)).json(), effective);
  assert.deepEqual(await (await post('efectivo', admin, {})).json(), effective);
  assert.equal((await post('ventas', seller, { ...sale, businessId: 'norte' })).status, 400);
  assert.equal((await post('ventas', seller, { ...sale, lines: [{ ...sale.lines[0], unitPrice: '2000' }] })).status, 400);
  const productUrl = base + '/catalogo/productos/' + productId;
  const revision = (await (await fetch(productUrl, { headers: authorization(admin) })).json()).revision;
  const season = (user, action, rev) => fetch(productUrl + '/' + action, write('POST', user, { revision: rev }));
  const stockBefore = await (await get('productos', seller)).json();
  assert.equal((await season(seller, 'suspender', revision)).status, 403);
  assert.equal((await season(otherAdmin, 'suspender', revision)).status, 404);
  assert.equal((await season(admin, 'suspender', revision)).status, 201);
  assert.equal((await season(admin, 'reactivar', revision)).status, 409);
  assert.deepEqual(await (await get('productos', seller)).json(), stockBefore);
  assert.deepEqual(await (await get('productos?venta=1', seller)).json(), []);
  assert.equal((await post('ventas', seller, sale)).status, 400);
  assert.equal((await season(admin, 'reactivar', revision + 1)).status, 201);
  assert.deepEqual(await (await get('productos?venta=1', seller)).json(), stockBefore);
  const confirmed = await post('ventas', seller, sale);
  assert.equal(confirmed.status, 201);
  const stored = await confirmed.json();
  assert.equal(stored.sale.total, '5000');
  assert.equal(stored.sale.payments[0].destinationId, 'caja-efectivo');
  assert.match(stored.registeredAt, /Z$/);
  assert.deepEqual(await (await post('ventas', seller, sale)).json(), stored);
  const edited = { ...sale, lines: [{ ...sale.lines[0], quantity: '3' }] };
  assert.equal((await post('ventas', seller, edited)).status, 409);
  const insufficient = {
    ...sale, saleId: 'venta-insuficiente', lines: [{ ...sale.lines[0], quantity: '8' }],
  };
  assert.equal((await post('ventas', seller, insufficient)).status, 409);
  assert.equal((await get('ventas/venta-insuficiente', admin)).status, 404);
  assert.equal((await get('ventas/venta-reintentable', otherAdmin)).status, 404);
  const { ticket, reference, ...details } = await (await get('ventas/venta-reintentable', admin)).json();
  assert.match(reference, /^[1-9][0-9]{0,15}$/);
  assert.ok(ticket.some(row => row.text === 'Referencia: ' + reference));
  assert.equal(ticket[0].text, 'centro');
  assert.equal(ticket.find(row => row.kind === 'total').amount, '$ 5.000 COP');
  assert.equal(ticket.find(row => row.kind === 'item').text, stored.sale.lines[0].productName);
  assert.deepEqual(details, {
    ...stored, cancellation: null, cancellationBlock: null, canCancel: true, customerName: 'Comprador', email: null, emailAvailable: false, photoAvailable: false,
  });
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '7500');
  const photo = {
    contentType: 'image/png',
    data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAAZ/p1sAAAAASUVORK5CYII=',
  };
  const transfer = { ...sale, saleId: 'venta-por-transferencia', destinationId: 'breb', photo };
  assert.equal((await post('ventas', seller, transfer)).status, 409);
  assert.equal((await post('transferencia', seller, { destinationId: 'breb' })).status, 403);
  for (const destinationId of ['breb', 'nequi']) {
    assert.equal((await post('transferencia', admin, { destinationId })).status, 201);
  }
  assert.deepEqual(await (await get('medios-pago', seller)).json(), {
    cashAvailable: true, transferOptions: [{ id: 'breb', name: 'Bre-B' }, { id: 'nequi', name: 'Nequi' }],
  });
  assert.deepEqual(await (await get('medios-pago', otherAdmin)).json(), { cashAvailable: false, transferOptions: [] });
  assert.equal((await post('ventas', seller, { ...transfer, photo: undefined })).status, 400);
  const transferred = await post('ventas', seller, transfer);
  assert.equal(transferred.status, 201);
  const transferReceipt = await transferred.json();
  assert.equal(transferReceipt.sale.payments[0].methodId, 'transferencia');
  assert.equal(transferReceipt.sale.payments[0].destinationId, 'breb');
  assert.deepEqual(await (await post('ventas', seller, transfer)).json(), transferReceipt);
  assert.equal((await post('ventas', seller, { ...transfer, destinationId: 'nequi' })).status, 409);
  const photoPath = 'ventas/' + transfer.saleId + '/foto';
  const activity = (kind, account) => fetch(base + '/auditoria?tipo=' + kind, { headers: authorization(account) });
  assert.equal((await activity('foto', seller)).status, 403);
  const photoEvents = await (await activity('foto', admin)).json();
  assert.deepEqual(photoEvents.items.map(item => [item.usuario, item.ventaId, item.photoAvailable]),
    [['mostrador', transfer.saleId, true]]);
  assert.equal((await (await activity('venta', admin)).json()).items.length, 2);
  const matches = await (await activity('venta&identificacion=' + encodeURIComponent('Ñandú'), admin)).json();
  assert.equal(matches.items.length, 2);
  assert.ok(matches.items.every(item => item.identificacion === 'Ñandú'));
  assert.equal((await (await activity('venta&identificacion=otro', admin)).json()).items.length, 0);
  assert.equal((await (await activity('foto', otherAdmin)).json()).items.length, 0);
  assert.deepEqual(await (await get(photoPath, seller)).json(), photo);
  assert.equal((await get(photoPath, otherAdmin)).status, 404);
  const withPhoto = await (await get('ventas', admin)).json();
  assert.deepEqual(withPhoto.sales.map(({ saleId, photoAvailable }) => [saleId, photoAvailable]), [
    [transfer.saleId, true], [sale.saleId, false],
  ]);
  await pool.query(`UPDATE sale_transfer_photos SET expires_at = now() - interval '1 second' WHERE sale_id = $1`, [transfer.saleId]);
  assert.equal((await get(photoPath, seller)).status, 404);
  const expiredPhoto = await (await get('ventas', admin)).json();
  assert.equal(expiredPhoto.sales.find(({ saleId }) => saleId === transfer.saleId).photoAvailable, false);
  const retention = new TransferPhotoRetention(pool);
  retention.onModuleInit();
  await retention.onModuleDestroy();
  assert.equal((await pool.query('SELECT 1 FROM sale_transfer_photos')).rowCount, 0);
  assert.deepEqual(await (await post('ventas', seller, transfer)).json(), transferReceipt);
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '5000');
  assert.equal((await get('ventas', seller)).status, 403);
  assert.deepEqual(await (await get('ventas', otherAdmin)).json(), { sales: [], next: null });
  const history = await (await get('ventas', admin)).json();
  assert.deepEqual(history.sales.map(({ saleId }) => saleId), [transfer.saleId, sale.saleId]);
  assert.ok(history.sales.every(({ photoAvailable }) => photoAvailable === false));
  const earlier = await (await get('ventas?after=' + transfer.saleId, admin)).json();
  assert.deepEqual(earlier.sales, [history.sales[1]]);
  const sendPath = 'ventas/' + transfer.saleId + '/correo';
  assert.equal((await post(sendPath, seller, {})).status, 409);
  assert.equal((await post(sendPath, otherAdmin, {})).status, 404);
  assert.equal((await post(sendPath, admin, { email: 'otro@example.test' })).status, 400);
  await pool.query('UPDATE customers SET email = $1 WHERE customer_id = $2', ['comprador@example.test', customer.id]);
  assert.equal((await post(sendPath, seller, {})).status, 503);
  const emails = [];
  const cashier = new CashierController(pool, async (...message) => { emails.push(message); });
  await cashier.emailReceipt(authorization(seller).authorization, transfer.saleId, {});
  assert.equal(emails.length, 1);
  assert.equal(emails[0][0], 'comprador@example.test');
  assert.match(emails[0][1], /^AlPos · .+ · Factura de venta$/);
  assert.match(emails[0][2], /Referencia: [0-9]{1,16}\n/);
  assert.match(emails[0][2], /Transferencia · Bre-B/);
  assert.match(emails[0][2], /Total: \$ 5[.]?000 COP/);
  const negotiatedLine = { productId, formatId: 'kg', quantity: '3', totalPrice: '200000.00' };
  const negotiated = { ...sale, saleId: 'venta-negociada', lines: [negotiatedLine] };
  const negotiatedResponse = await post('ventas', seller, negotiated);
  assert.equal(negotiatedResponse.status, 201);
  const negotiatedReceipt = await negotiatedResponse.json();
  assert.equal(negotiatedReceipt.sale.total, '200000');
  assert.equal(negotiatedReceipt.sale.lines[0].unitPrice, undefined);
  assert.equal(negotiatedReceipt.sale.payments[0].amount, '200000');
  assert.deepEqual(await (await post('ventas', seller, negotiated)).json(), negotiatedReceipt);
  assert.equal((await post('ventas', seller, { ...negotiated, lines: [{ ...negotiatedLine, totalPrice: '200001' }] })).status, 409);
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '2000');
  await cashier.emailReceipt(authorization(seller).authorization, negotiated.saleId, {});
  assert.match(emails[1][2], /Total: \$ 200\.000 COP/);
  const printed = await (await get('ventas/' + negotiated.saleId, seller)).json();
  for (const row of printed.ticket) {
    assert.ok(emails[1][2].includes(row.text + (row.amount ? ': ' + row.amount : '')));
  }
  await verifySellerStock(base, write, authorization, { admin, seller, otherAdmin }, productId, pool, sale);
  await verifyCreditSale({ get, post, admin, seller, otherAdmin, sale, cashier, emails, authorization });
  assert.equal((await fetch(customerUrl, { method: 'DELETE', headers: authorization(seller) })).status, 403);
  assert.equal((await fetch(customerUrl, { method: 'DELETE', headers: authorization(admin) })).status, 204);
  assert.equal((await get('clientes/' + customer.id, admin)).status, 404);
  assert.deepEqual(await (await get('clientes?documentNumber=Ñandú', admin)).json(), []);
  assert.equal((await (await get('ventas/' + transfer.saleId, admin)).json()).customerName, 'Comprador');
  assert.equal((await post('ventas', seller, { ...sale, saleId: 'cliente-eliminado' })).status, 400);
  await verifyProductImage(base, write, authorization, { admin, seller, otherAdmin }, productId);
  await verifyPurchaseCancellation({ base, pool, get, post, write, authorization, admin, seller, otherAdmin, purchase, sale });

  await verifyMixedBasket({ base, get, post, write, admin, seller, purchase, productId, transfer, sale, photo });
}

async function verifyMixedBasket({ base, get, post, write, admin, seller, purchase, productId, transfer, sale, photo }) {
  const second = await fetch(base + '/catalogo/productos', write('POST', admin, {
    name: 'Zapallo mixto', baseUnit: 'g',
    formats: [{ id: 'kg', name: 'Kg', kind: 'fixed', factorToBase: '1000', saleEnabled: true }],
  }));
  assert.equal(second.status, 201);
  const secondId = (await second.json()).id;
  assert.equal((await post('compras', admin, { ...purchase, purchaseId: 'stock-mixto',
    lines: [{ ...purchase.lines[0], productId: secondId }],
  })).status, 201);
  const basket = {
    ...transfer, saleId: 'mixta', customerId: null, cashAmount: '3000', transferAmount: '6000',
    lines: [sale.lines[0], { productId: secondId, formatId: 'kg', quantity: '2', totalPrice: '4000' }],
  };
  const quantities = async () => Object.fromEntries((await (await get('productos', seller)).json())
    .map(item => [item.id, Number(item.quantity)]));
  const before = await quantities();
  assert.equal((await post('ventas', seller, { ...basket, cashAmount: '2000' })).status, 400);
  assert.deepEqual(await quantities(), before);
  const confirmed = await post('ventas', seller, basket);
  assert.equal(confirmed.status, 201);
  const result = await confirmed.json();
  assert.equal(result.sale.total, '9000');
  assert.deepEqual(result.sale.payments.map(p => [p.destinationId, p.amount]),
    [['caja-efectivo', '3000'], ['breb', '6000']]);
  assert.deepEqual(await (await post('ventas', seller, basket)).json(), result);
  assert.equal((await post('ventas', seller, { ...basket, cashAmount: '4000', transferAmount: '5000' })).status, 409);
  assert.deepEqual(await quantities(), { ...before, [productId]: before[productId] - 2500, [secondId]: 8000 });
  assert.deepEqual(await (await get('ventas/mixta/foto', seller)).json(), photo);
}

async function verifyPurchaseCancellation({ base, pool, get, post, write, authorization, admin, seller, otherAdmin, purchase, sale }) {
  const { rows: [{ today, yesterday, tomorrow }] } = await pool.query(`
    SELECT day::text AS today, (day-1)::text AS yesterday, (day+1)::text AS tomorrow
    FROM (SELECT (clock_timestamp() AT TIME ZONE 'America/Bogota')::date AS day) d`);
  const reason = 'Compra ingresada dos veces';
  const read = async id => (await get('compras/' + id, admin)).json();
  const cancel = (id, account = admin, changes = {}) =>
    post('compras/' + id + '/cancelar', account, { reason, paymentConfirmed: true, ...changes });
  const buy = async (purchaseId, date = today) =>
    assert.equal((await post('compras', admin, { ...purchase, purchaseId, date })).status, 201);
  const stock = async () => Number((await (await get('productos', seller)).json())[0].quantity);
  const initial = await stock();
  const paid = 'compra-cancelable';
  await buy(paid);
  const before = await read(paid);
  assert.equal(before.cancellation, null);
  assert.equal(before.cancellationBlock, null);
  assert.equal((await cancel(paid, seller)).status, 403);
  assert.equal((await cancel(paid, otherAdmin)).status, 404);
  for (const input of [{ reason: ' ' }, { paymentConfirmed: false }, { paymentConfirmed: 'true' }]) {
    assert.equal((await cancel(paid, admin, input)).status, 400);
  }
  assert.equal(await stock(), initial + 10000);
  const attempts = await Promise.all([cancel(paid), cancel(paid)]);
  assert.deepEqual(attempts.map(response => response.status), [200, 200]);
  const after = await read(paid);
  assert.deepEqual(after.purchase, before.purchase);
  assert.equal(after.cancellation.reason, reason);
  assert.ok(after.cancellation.actor && Date.parse(after.cancellation.at));
  assert.equal(await stock(), initial);
  const historyForPurchase = async (tipo, id) => (await (await fetch(base + '/auditoria?tipo=' + tipo,
    { headers: authorization(admin) })).json()).items.filter(i => i.compraId === id);
  assert.equal((await historyForPurchase('compra', paid))[0].cancelada, true);
  const events = await historyForPurchase('cancelacion', paid);
  assert.equal(events.length, 1);
  assert.ok(events[0].detalle.includes(reason));

  const blocked = async id => {
    const quantity = await stock();
    assert.ok((await read(id)).cancellationBlock);
    assert.equal((await cancel(id)).status, 409);
    assert.equal((await read(id)).cancellation, null);
    assert.equal(await stock(), quantity);
  };
  await buy('compra-consumida');
  assert.equal((await post('ventas', seller, {
    ...sale, saleId: 'consume-compra', customerId: null,
    lines: [{ ...sale.lines[0], quantity: String(initial / 1000 + 1) }],
  })).status, 201);
  await blocked('compra-consumida');
  await buy('compra-de-ayer', yesterday);
  await blocked('compra-de-ayer');

  const loans = (path, input) => fetch(base + '/prestamos/' + path, write('POST', admin, input));
  const supplier = await loans('proveedores', {
    name: 'Proveedor de prueba', documentNumber: 'PR01', email: 'proveedor@example.test',
  });
  assert.equal(supplier.status, 201);
  const supplierId = (await supplier.json()).id;
  const order = async (purchaseId, received = true) => {
    const response = await loans('pedidos', {
      purchaseId, supplierId, line: purchase.lines[0], date: today, dueDate: tomorrow, received,
    });
    assert.equal(response.status, 201);
  };
  const debt = async id => (await fetch(base + '/prestamos/' + id, { headers: authorization(admin) })).json();
  const prior = await stock();
  await order('compra-credito');
  const original = (await historyForPurchase('cartera', 'compra-credito'))[0];
  assert.equal((await cancel('compra-credito', admin, { paymentConfirmed: false })).status, 200);
  assert.equal(await stock(), prior);
  const closed = await debt('compra-credito');
  assert.equal(Number(closed.balance), 0);
  assert.equal(closed.purchaseCancelled, true);
  assert.equal((await historyForPurchase('compra', 'compra-credito'))[0].at, original.at);
  await order('compra-abonada');
  assert.equal((await loans('compra-abonada/abonos', {
    repaymentId: 'primer-abono', date: today, amount: '5000',
  })).status, 201);
  await blocked('compra-abonada');
  assert.equal(Number((await debt('compra-abonada')).balance), 15000);
  await order('compra-parcial', false);
  assert.equal((await loans('compra-parcial/recibir', {
    quantity: '5', reason: 'El proveedor entregó solo la mitad',
  })).status, 201);
  await blocked('compra-parcial');
}

async function verifyCreditSale({ get, post, admin, seller, otherAdmin, sale, cashier, emails, authorization }) {
  const credit = { ...sale, saleId: 'credito-cliente', dueDate: '2099-01-10' };
  assert.equal((await post('ventas', seller, { ...credit, customerId: null })).status, 400);
  assert.equal((await post('ventas', seller, { ...credit, dueDate: '1990-01-01' })).status, 400);
  assert.equal((await post('ventas', seller, { ...credit, destinationId: 'caja-efectivo' })).status, 400);
  const response = await post('ventas', seller, credit);
  assert.equal(response.status, 201);
  const receipt = await response.json();
  assert.deepEqual(receipt.sale.payments, []);
  assert.equal(receipt.sale.paidAmount, '0');
  assert.equal(receipt.sale.settlement.balance, '5000');
  assert.deepEqual(await (await post('ventas', seller, credit)).json(), receipt);
  assert.equal((await post('ventas', seller, { ...credit, dueDate: '2099-01-11' })).status, 409);
  const path = 'creditos/' + credit.saleId;
  const pay = (who, repaymentId, amount) => post(path + '/abonos', who, { repaymentId, amount });
  assert.equal((await get('creditos', seller)).status, 403);
  assert.equal((await get(path, otherAdmin)).status, 404);
  assert.equal((await pay(seller, 'primero', '2000')).status, 403);
  assert.equal((await pay(admin, 'primero', '2000')).status, 201);
  assert.equal((await pay(admin, 'primero', '2000')).status, 201);
  assert.equal((await pay(admin, 'primero', '2001')).status, 409);
  assert.equal((await pay(admin, 'final', '3001')).status, 400);
  assert.equal((await (await get('creditos', admin)).json())[0].pending, '3000');
  await cashier.emailReceipt(authorization(seller).authorization, credit.saleId, {});
  assert.match(emails.at(-1)[2], /Abono · .*: \$ 2[.]?000/);
  assert.match(emails.at(-1)[2], /Saldo pendiente: \$ 3[.]?000/);
  assert.equal((await pay(admin, 'final', '3000')).status, 201);
  assert.deepEqual(await (await get('creditos', admin)).json(), []);
  const settled = await (await get(path, seller)).json();
  assert.equal(settled.pending, '0');
  assert.deepEqual(settled.payments.map(item => item.amount), ['2000', '3000']);
  const lossSale = { ...credit, saleId: 'credito-incobrable' };
  assert.equal((await post('ventas', seller, lossSale)).status, 201);
  const lossPath = 'creditos/' + lossSale.saleId;
  const close = (actor, pending, reason) => post(lossPath + '/perdida', actor, { pending, reason });
  assert.equal((await close(seller, '5000', 'Insolvencia')).status, 403);
  assert.equal((await close(admin, '5000', '   ')).status, 400);
  const partial = { repaymentId: 'antes-de-perdida', amount: '2000' };
  assert.equal((await post(lossPath + '/abonos', admin, partial)).status, 201);
  assert.equal((await close(admin, '5000', 'Saldo desactualizado')).status, 409);
  assert.equal((await close(admin, '3000', 'Insolvencia')).status, 201);
  assert.equal((await close(admin, '3000', 'Insolvencia')).status, 201);
  assert.equal((await post(lossPath + '/abonos', admin, { ...partial, repaymentId: 'otro' })).status, 400);
  const loss = await (await get(lossPath, admin)).json();
  assert.equal(loss.loss.reason, 'Insolvencia');
  assert.equal(loss.loss.amount, '3000');
  assert.equal(loss.total, '2000');
  assert.equal(loss.pending, '0');
  assert.equal(loss.payments.length, 1);
}

async function verifySellerStock(base, write, authorization, { admin, seller, otherAdmin }, productId, pool, sale) {
  const get = (path, account) => fetch(base + '/caja/' + path, { headers: account ? authorization(account) : {} });
  const post = (path, account, payload) => fetch(base + '/caja/' + path, write('POST', account, payload));
  const entry = { entryId: 'entrada-vendedor', productId, unit: 'kg', quantity: '12' };
  assert.equal((await get('entradas-stock')).status, 401);
  assert.equal((await post('entradas-stock', otherAdmin, entry)).status, 400);
  assert.equal((await post('entradas-stock', seller, { ...entry, formatId: 'kg' })).status, 400);
  assert.equal((await post('entradas-stock', seller, { ...entry, unit: 'unit' })).status, 400);
  const createdEntry = await post('entradas-stock', seller, entry);
  assert.equal(createdEntry.status, 201);
  const initial = await createdEntry.json();
  assert.deepEqual(await (await post('entradas-stock', seller, entry)).json(), initial);
  assert.deepEqual(await (await get('entradas-stock', seller)).json(), { entries: [initial], next: null });
  assert.deepEqual(await (await get('entradas-stock', admin)).json(), { entries: [], next: null });
  const fix = { correctionId: 'corrige-entrada', quantity: '10', reason: 'Recuento de prueba', revision: 1 };
  const correct = (account, change) => fetch(base + '/caja/entradas-stock/' + entry.entryId, write('PUT', account, change));
  assert.equal((await correct(admin, fix)).status, 404);
  assert.equal((await correct(otherAdmin, fix)).status, 404);
  const correction = await correct(seller, fix);
  assert.equal(correction.status, 200);
  const corrected = await correction.json();
  assert.equal(corrected.quantity, '10');
  assert.equal(corrected.revision, 2);
  assert.deepEqual(await (await correct(seller, fix)).json(), corrected);
  assert.equal((await correct(seller, { ...fix, correctionId: 'revisión-vencida' })).status, 409);
  assert.deepEqual((await pool.query(
    `SELECT delta::text, reason FROM manual_stock_movements WHERE entry_id = $1 ORDER BY revision`, [entry.entryId],
  )).rows, [{ delta: '12000', reason: null }, { delta: '-2000', reason: fix.reason }]);
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '12000');
  const consumesStock = { ...sale, customerId: null, saleId: 'venta-usa-stock-vendedor', lines: [{ ...sale.lines[0], quantity: '4' }] };
  assert.equal((await post('ventas', seller, consumesStock)).status, 201);
  assert.equal((await post('ventas', seller, consumesStock)).status, 201);
  const quickPath = 'ventas/' + consumesStock.saleId;
  const quick = await (await get(quickPath, seller)).json();
  assert.equal(quick.sale.customerId, null);
  assert.equal(quick.customerName, 'Venta rápida');
  assert.equal(quick.emailAvailable, false);
  assert.equal(quick.canCancel, true);
  assert.equal((await post(quickPath + '/correo', seller, {})).status, 409);
  assert.equal((await correct(seller, { ...fix, correctionId: 'ajuste-sin-stock', quantity: '0', revision: 2 })).status, 409);
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '8000');
  const cancel = (user, reason = 'Cantidad incorrecta') => post(quickPath + '/cancelar', user, { reason, confirmed: true });
  assert.equal((await post(quickPath + '/cancelar', seller, { reason: 'Sin confirmar' })).status, 400);
  assert.equal((await cancel(otherAdmin)).status, 404);
  assert.equal((await cancel(seller, '  ')).status, 400);
  const [one, two] = await Promise.all([cancel(seller), cancel(seller)]);
  assert.equal(one.status, 200);
  assert.equal(two.status, 200);
  const cancelled = await (await get(quickPath, seller)).json();
  assert.equal(cancelled.cancellation.reason, 'Cantidad incorrecta');
  assert.equal(cancelled.canCancel, false);
  assert.equal(cancelled.ticket[1].text, 'VENTA CANCELADA');
  assert.equal((await (await get('productos', seller)).json())[0].quantity, '12000');
  const history = async tipo => (await (await fetch(base + '/auditoria?tipo=' + tipo,
    { headers: authorization(admin) })).json()).items.filter(i => i.ventaId === consumesStock.saleId);
  assert.equal((await history('venta'))[0].cancelada, true);
  const events = await history('cancelacion');
  assert.equal(events.length, 1);
  assert.match(events[0].detalle, /Cantidad incorrecta/);
  assert.equal(events[0].usuario, cancelled.cancellation.actor);
}

async function verifyProductImage(base, write, authorization, { admin, seller, otherAdmin }, productId) {
  const path = base + '/caja/productos/' + productId + '/imagen';
  const image = {
    contentType: 'image/png',
    data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAAZ/p1sAAAAASUVORK5CYII=',
  };
  const put = (account, body) => fetch(path, write('PUT', account, body));
  const get = (account) => fetch(path, { headers: authorization(account) });
  assert.equal((await fetch(path)).status, 401);
  assert.equal((await get(seller)).status, 404);
  assert.equal((await put(seller, image)).status, 403);
  assert.equal((await put(otherAdmin, image)).status, 404);
  const sized = size => {
    const data = Buffer.alloc(size);
    Buffer.from(image.data, 'base64').copy(data);
    return { ...image, data: data.toString('base64') };
  };
  assert.equal((await put(admin, sized(131072))).status, 204);
  for (const body of [
    { ...image, contentType: 'image/svg+xml' },
    { ...image, contentType: 'image/jpeg' },
    { ...image, data: image.data + '\n' },
    sized(131073),
    { ...image, url: 'https://example.invalid/imagen' },
  ]) {
    assert.equal((await put(admin, body)).status, 400);
  }
  assert.equal((await put(admin, image)).status, 204);
  assert.equal((await put(admin, image)).status, 204);
  const content = await get(seller);
  assert.equal(content.status, 200);
  assert.equal(content.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await content.json(), image);
  assert.equal((await get(otherAdmin)).status, 404);
  const products = await (await fetch(base + '/caja/productos', { headers: authorization(seller) })).json();
  assert.equal(products[0].hasImage, true);
  assert.equal(products[0].data, undefined);
}
