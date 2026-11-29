const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  PostgresSaleRepaymentRepository,
} = require('../dist/modules/sales/postgres-sale-repayment-repository.js');

test('conserva el error original y descarta la conexión si falla el rollback', async () => {
  const operationError = new Error('Falló la operación de abono');
  const commands = [];
  const releases = [];
  const client = {
    async query(sql) {
      const command = sql.trimStart().split(/\s/, 1)[0];
      commands.push(command);
      if (command === 'SELECT') throw operationError;
      if (command === 'ROLLBACK') throw new Error('Falló el rollback');
      assert.equal(command, 'BEGIN');
    },
    release(discard) {
      releases.push(discard);
    },
  };
  const repository = new PostgresSaleRepaymentRepository({ connect: async () => client });

  await assert.rejects(repository.register('negocio', 'venta', {
    repaymentId: 'abono', amount: '1', methodId: 'efectivo', methodName: 'Efectivo',
    destinationId: 'caja', destinationName: 'Caja',
  }), (error) => error === operationError);
  assert.deepEqual(commands, ['BEGIN', 'SELECT', 'ROLLBACK']);
  assert.deepEqual(releases, [true]);
});
