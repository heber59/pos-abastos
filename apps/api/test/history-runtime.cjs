// Ejecutar desde apps/api en una base de prueba recién migrada con el rol de la API.
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { BusinessAuditController } = require('./dist/modules/audit/business-audit.controller.js');
const { PostgresStaffCredentials } = require('./dist/modules/staff/postgres-staff-credentials.js');
const { PostgresStaffSessionRepository } = require('./dist/modules/staff/postgres-staff-session-repository.js');

async function verify(pool) {
  assert.equal((await pool.query('SELECT current_user')).rows[0].current_user, 'pos_runtime');
  const id = randomUUID();
  const admin = await new PostgresStaffCredentials(pool).provisionInitialAdministrator(id, id, randomUUID());
  const session = await new PostgresStaffSessionRepository(pool).issue(admin, id, new Date(Date.now() + 60000));
  const history = await new BusinessAuditController(pool).list('Bearer ' + session.token);
  assert.ok(Array.isArray(history.items));
  const { rows: [rights] } = await pool.query(`
    SELECT has_table_privilege('purchase_cancellations', 'INSERT') AS create_event,
           has_table_privilege('purchase_cancellations', 'UPDATE,DELETE,TRUNCATE') AS rewrite`);
  assert.deepEqual(rights, { create_event: true, rewrite: false });
  console.log('Historial y permisos de cancelación verificados con pos_runtime');
}

const pool = new Pool();
verify(pool).finally(() => pool.end());
