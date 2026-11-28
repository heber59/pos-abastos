const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PostgresInventoryRepository } = require('../dist/modules/inventory/postgres-inventory-repository.js');

test('valida los filtros antes de consultar el historial', async () => {
  const repo = new PostgresInventoryRepository({ query: () => assert.fail('Consulta inesperada') });
  for (const [filters, message] of [
    [{ from: '2026-02-29' }, /Fecha inicial/],
    [{ to: '2026-11-31' }, /Fecha final/],
    [{ from: '2026-11-28', to: '2026-11-27' }, /fecha inicial/],
    [{ productId: '' }, /identificador/],
    [{ actorId: ' con espacios ' }, /identificador/],
    [{ type: 'sale' }, /tipo de movimiento/],
    [{ limit: 0 }, /límite/],
    [{ limit: 201 }, /límite/],
    [{ limit: 1.5 }, /límite/],
  ]) {
    await assert.rejects(repo.listMovements('negocio', filters), message);
  }
  await assert.rejects(repo.listMovements(''), /identificador/);
});

test('la consulta sin filtros se limita a los primeros cien movimientos del negocio', async () => {
  const repo = new PostgresInventoryRepository({
    async query(_sql, parameters) {
      assert.deepEqual(parameters, ['negocio', null, null, null, null, null, 100]);
      return { rows: [] };
    },
  });
  assert.deepEqual(await repo.listMovements('negocio'), []);
});
