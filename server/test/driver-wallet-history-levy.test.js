const test = require('node:test');
const assert = require('node:assert/strict');
const { combineDriverHistory } = require('../services/driverWalletHistory');

test('driver wallet history shows a dated levy debit alongside existing credits', () => {
  const result = combineDriverHistory([{ transaction: 'addmoney', type: 'credit', updated_at: '100' }], [
    { ride_id: 'ride-1', amount: 50, recorded_at: new Date(200000) }
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].transaction, 'LATRA levy (0.5%)');
  assert.equal(result[0].type, 'debit');
  assert.equal(result[0].updated_at, '200');
  assert.equal(result[1].transaction, 'addmoney');
});
