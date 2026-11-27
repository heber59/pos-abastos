const assert = require('node:assert/strict');
const { test } = require('node:test');
const { resolveStaffPrincipal } = require('../dist/modules/staff/staff-principal.js');

test('una sesión ausente no consulta las membresías', async () => {
  const memberships = { findActiveRole: () => assert.fail('Consulta inesperada') };
  assert.equal(await resolveStaffPrincipal(memberships, null, 'negocio'), null);
});

test('el principal toma el negocio solicitado y el rol de la membresía consultada', async () => {
  const identity = { staffId: 'personal-01', businessId: 'centro', role: 'administrator' };
  const memberships = {
    async findActiveRole(businessId, staffId) {
      assert.equal(businessId, 'norte');
      assert.equal(staffId, 'personal-01');
      return 'seller';
    },
  };
  assert.deepEqual(await resolveStaffPrincipal(memberships, identity, 'norte'), {
    staffId: 'personal-01', businessId: 'norte', role: 'seller',
  });
});

test('una identidad sin membresía activa se resuelve sin acceso', async () => {
  const memberships = { findActiveRole: async () => null };
  assert.equal(await resolveStaffPrincipal(memberships, { staffId: 'personal-01' }, 'norte'), null);
});
