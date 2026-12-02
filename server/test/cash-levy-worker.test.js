const test = require('node:test');
const assert = require('node:assert/strict');
const { markNewCashPayment, processCashLevyPayment } = require('../services/cashLevyReconciliationWorker');

test('only new cash payments are marked for levy processing', () => {
  assert.equal(markNewCashPayment({ payment_type: 'cash' }).latra_credit_state, 'pending');
  assert.equal(markNewCashPayment({ payment_type: 'wallet' }).latra_credit_state, undefined);
});

test('an unmatched payment is held for review without changing driver credit', async () => {
  let saved;
  const Payments = { updateOne(filter, update) { saved = { filter, update }; return { async exec() {} }; } };
  const Rides = { findById() { return { lean() { return this; }, async exec() { return { _id: 'r', driver_id: 'different' }; } }; } };
  const payment = { _id: 'p', onride_id: 'r', driver_id: 'd', payment_type: 'cash', payment_status: 'paid' };
  const result = await processCashLevyPayment({ Payments, Driver: {}, Rides, payment });
  assert.equal(result.state, 'held');
  assert.equal(saved.filter.latra_credit_state, 'pending');
  assert.equal(saved.update.$set.latra_credit_error, 'payment_ride_mismatch');
});
