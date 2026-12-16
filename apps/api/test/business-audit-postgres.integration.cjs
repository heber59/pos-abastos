require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { BusinessAuditController } = require('../dist/modules/audit/business-audit.controller.js');
const { CashierController } = require('../dist/modules/cashier/cashier.controller.js');
const { PostgresStaffSessionRepository } = require('../dist/modules/staff/postgres-staff-session-repository.js');
const { PostgresStaffCredentials } = require('../dist/modules/staff/postgres-staff-credentials.js');
const { auditedWrite } = require('../dist/database/audited-write.js');

test('actividad por negocio, actor, producto, día colombiano y página', async () => {
  const connectionString = process.env.POS_TEST_DATABASE_URL;
  assert.ok(connectionString, 'Indica una base descartable');
  const schema = 'audit_test_' + randomUUID().replaceAll('-', '');
  const pool = new Pool({ connectionString, options: '-c search_path=' + schema, max: 1 });
  try {
    await pool.query('CREATE SCHEMA ' + schema);
    try {
      const dir = join(__dirname, '../src/database/migrations');
      for (const name of (await readdir(dir)).filter(file => file.endsWith('.sql')).sort()) {
        if (name.startsWith('030-')) await seedHistory(pool);
        await pool.query(await readFile(join(dir, name), 'utf8'));
      }
      await verifyActivity(pool);
    } finally {
      await pool.query('DROP SCHEMA ' + schema + ' CASCADE');
    }
  } finally {
    await pool.end();
  }
});

async function seedHistory(pool) {
  await pool.query(`
    INSERT INTO staff_memberships (business_id, staff_id, role, active)
      VALUES ('sur', 'operador1', 'seller', true);
    INSERT INTO customers (business_id, customer_id, name, document_number) VALUES ('sur', 'c', 'Cliente', '123');
    INSERT INTO catalog_products (business_id, product_id, name, base_unit, formats)
      VALUES ('sur', 'p', 'Piña', 'unit', '[]');
    INSERT INTO manual_stock_movements (business_id, operation_id, entry_id, actor_id, revision,
      product_id, product_name, format_id, format_name, base_unit, factor, quantity, delta, registered_at)
      VALUES ('sur', 'e', 'e', 'operador1', 1, 'p', 'Piña', 'un', 'Unidad', 'unit', 1, 3, 3, '2026-01-02T04:59:59Z');
    INSERT INTO sales (business_id, sale_id, customer_id, registered_at, lines, payments,
      total, paid_amount, balance, settlement_status)
      VALUES ('sur','v','c','2026-01-02T05:00:00Z','[{}]','[]',12.34,12.34,0,'paid');
    INSERT INTO sale_inventory_movements VALUES ('sur','v',1,'p','unit',1,'operador1');
    INSERT INTO sale_transfer_photos VALUES ('sur','v','image/png','x', now() + interval '1 hour');
  `);
}

async function verifyActivity(pool) {
  const staff = new PostgresStaffCredentials(pool);
  const sessions = new PostgresStaffSessionRepository(pool);
  const login = async (principal) => 'Bearer ' + (await sessions.issue(
    principal, principal.businessId, new Date(Date.now() + 60_000),
  )).token;
  const principal = await staff.provisionInitialAdministrator('sur', 'carmen', randomUUID());
  const admin = await login(principal);
  const other = await login(await staff.provisionInitialAdministrator('norte', 'nora', randomUUID()));
  const seller = await login(await staff.createSeller(principal, 'juan', 'V1!' + randomUUID()));
  const audit = new BusinessAuditController(pool);
  const read = (...filters) => audit.list(admin, ...filters);
  await assert.rejects(audit.list(undefined), { status: 401 });
  await assert.rejects(audit.list(seller), { status: 403 });
  await assert.rejects(read('2026-02-29'), { status: 400 });
  await assert.rejects(read('', 'desconocido'), { status: 400 });
  await assert.rejects(read('', '', '', '', '9223372036854775808'), { status: 400 });
  assert.deepEqual((await audit.list(other, '', 'venta')).items, []);
  assert.deepEqual((await read('2026-01-01')).items.map(item => item.tipo), ['stock']);
  const sales = await read('2026-01-02', 'venta', '123', 'p');
  assert.equal(sales.items.length, 1);
  assert.equal(sales.items[0].identificacion, '123');
  assert.equal(sales.items[0].usuario, 'operador1');
  assert.equal((await read('', 'venta', 'operador1')).items.length, 0);
  assert.equal(sales.items[0].total, '12.34');
  assert.equal(sales.items[0].photoAvailable, true);
  assert.match(sales.items[0].detalle, /1 línea$/);
  const extra = await login(principal);
  await sessions.revoke(extra.slice(7));
  const activity = (await read('', 'sesion')).items.filter(item => item.usuario === 'carmen');
  assert.deepEqual(activity.map(item => item.detalle), ['Sesión finalizada', 'Acceso al negocio', 'Acceso al negocio']);
  assert.ok(!JSON.stringify(activity).includes(extra.slice(7)));
  await pool.query("DELETE FROM sale_transfer_photos WHERE business_id = 'sur'");
  assert.equal((await read('', 'venta')).items[0].photoAvailable, false);
  assert.deepEqual((await read('', 'foto')).items.map(item => item.usuario), ['sistema', 'operador1']);

  const edit = async (client, factorToBase) => client.query(
    "UPDATE catalog_products SET formats = $1 WHERE business_id='sur' AND product_id='p'",
    [JSON.stringify([{ id: 'caja', name: 'Caja', factorToBase, saleEnabled: true }])],
  );
  await auditedWrite(pool, principal, client => edit(client, '4'));
  await auditedWrite(pool, principal, client => edit(client, '6'));
  await assert.rejects(auditedWrite(pool, principal, async client => {
    await edit(client, '8');
    throw new Error('Revertir');
  }), /Revertir/);
  const formats = (await read('', 'formato', '', 'p')).items;
  assert.equal(formats.length, 2);
  assert.match(formats[0].detalle, /Caja.*4 unit.*→.*6 unit/);
  assert.equal((await read('', 'formato', '', 'otro')).items.length, 0);
  const cashier = new CashierController(pool);
  await cashier.createCustomer(seller, { name: 'Privado', email: 'info@example.test', documentNumber: '54321' });
  const customers = (await read('', 'cliente')).items;
  assert.equal(customers[0].usuario, 'juan');
  assert.doesNotMatch(JSON.stringify(customers), /Privado|example|54321/);
  await assert.rejects(pool.query('DELETE FROM business_audit'), { code: '55000' });
  await pool.query(`INSERT INTO customers (business_id, customer_id, name, document_number)
    SELECT 'sur', i::text, 'Otro', i::text FROM generate_series(1,30) i`);
  const page = await read('', 'cliente');
  assert.equal(page.items.length, 30);
  assert.ok(page.items.every(item => !item.usuario));
  const next = await read('', 'cliente', '', '', page.nextCursor);
  assert.deepEqual(next.items, customers);
  assert.equal(next.nextCursor, null);
}
