const test = require('node:test');
const assert = require('node:assert/strict');
const { reconcileCashRideLevy } = require('../services/reconcileCashRideLevy');

function models() {
  const driver = { walletmoney: 100, latra_credit_entries: [] };
  let failReceipt = true;
  const Driver = {
    findOneAndUpdate(filter, update) { return { lean() { return this; }, async exec() {
      if (driver.latra_credit_entries.some(e => e.ride_id === filter['latra_credit_entries.ride_id'].$ne)) return null;
      driver.walletmoney += update.$inc.walletmoney;
      driver.latra_credit_entries.push(update.$push.latra_credit_entries);
      return driver;
    } }; },
    findById() { return { select() { return this; }, lean() { return this; }, async exec() { return driver; } }; }
  };
  const Rides = { updateOne() { return { async exec() {
    if (failReceipt) { failReceipt = false; throw new Error('temporary receipt write failure'); }
    return { matchedCount: 1 };
  } }; } };
  return { Driver, Rides, driver };
}

test('a failed receipt update can be retried without another debit', async () => {
  const m = models();
  const args = { ...m, ride: { _id: 'r', driver_id: 'd', total: 10000 }, payment: { onride_id: 'r', driver_id: 'd', payment_type: 'cash', payment_status: 'paid', baseprice: 10000 } };
  await assert.rejects(reconcileCashRideLevy(args), /receipt write failure/);
  assert.equal((await reconcileCashRideLevy(args)).status, 'recorded');
  assert.equal(m.driver.walletmoney, 50);
  assert.equal(m.driver.latra_credit_entries.length, 1);
});

test('a mismatched driver or unconfirmed payment never causes a debit', async () => {
  const m = models();
  const ride = { _id: 'r', driver_id: 'd', total: 10000 };
  const payment = { onride_id: 'r', driver_id: 'other', payment_type: 'cash', payment_status: 'paid', baseprice: 10000 };
  assert.equal((await reconcileCashRideLevy({ ...m, ride, payment })).status, 'payment_ride_mismatch');
  payment.driver_id = 'd'; payment.payment_status = 'pending';
  assert.equal((await reconcileCashRideLevy({ ...m, ride, payment })).status, 'not_paid_cash');
  assert.equal(m.driver.walletmoney, 100);
});
