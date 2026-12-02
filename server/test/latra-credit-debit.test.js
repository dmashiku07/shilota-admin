const test = require('node:test');
const assert = require('node:assert/strict');
const { debitCashRide } = require('../services/latraCreditDebit');

function fakeDriver(startingBalance) {
  const driver = { walletmoney: startingBalance, latra_credit_entries: [] };
  return {
    driver,
    findOneAndUpdate(filter, update) {
      return { lean() { return this; }, async exec() {
        const already = driver.latra_credit_entries.some(e => e.ride_id === filter['latra_credit_entries.ride_id'].$ne);
        if (already || driver.walletmoney < filter.walletmoney.$gte || driver.walletmoney <= 0) return null;
        driver.walletmoney += update.$inc.walletmoney;
        driver.latra_credit_entries.push(update.$push.latra_credit_entries);
        return driver;
      } };
    },
    findById() { return { select() { return this; }, lean() { return this; }, async exec() { return driver; } }; }
  };
}

test('two simultaneous retries deduct 0.5 percent once', async () => {
  const Driver = fakeDriver(100);
  const request = { Driver, driverId: 'driver', rideId: 'ride', fare: 10000 };
  const results = await Promise.all([debitCashRide(request), debitCashRide(request)]);
  assert.deepEqual(results.map(x => x.status).sort(), ['already_debited', 'debited']);
  assert.equal(Driver.driver.walletmoney, 50);
  assert.equal(Driver.driver.latra_credit_entries.length, 1);
});

test('insufficient credit is not debited', async () => {
  const Driver = fakeDriver(20);
  const result = await debitCashRide({ Driver, driverId: 'driver', rideId: 'ride', fare: 10000 });
  assert.equal(result.status, 'insufficient_credit');
  assert.equal(Driver.driver.walletmoney, 20);
  assert.equal(Driver.driver.latra_credit_entries.length, 0);
});

test('a retry with a changed fare is flagged without a second debit', async () => {
  const Driver = fakeDriver(100);
  await debitCashRide({ Driver, driverId: 'driver', rideId: 'ride', fare: 10000 });
  const result = await debitCashRide({ Driver, driverId: 'driver', rideId: 'ride', fare: 12000 });
  assert.equal(result.status, 'fare_conflict');
  assert.equal(Driver.driver.walletmoney, 50);
  assert.equal(Driver.driver.latra_credit_entries.length, 1);
});
