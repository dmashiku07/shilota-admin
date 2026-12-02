const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { reconcileCashRideLevy } = require('../services/reconcileCashRideLevy');
const { processCashLevyPayment } = require('../services/cashLevyReconciliationWorker');
const Driver = require('../schema/driver');
const Rides = require('../schema/rides');
const Payments = require('../schema/payments');

const uri = process.env.SHILOTA_TEST_MONGO_URI || '';
test('standalone MongoDB: concurrent reconciliation debits once and retry repairs receipt', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) {
    throw new Error('This test accepts only a named local test database.');
  }
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  try {
    await mongoose.connection.dropDatabase();
    const driverId = new mongoose.Types.ObjectId();
    const rideId = new mongoose.Types.ObjectId();
    const paymentId = new mongoose.Types.ObjectId();
    await Driver.collection.insertOne({ _id: driverId, walletmoney: 100, latra_credit_entries: [] });
    await Rides.collection.insertOne({ _id: rideId, driver_id: String(driverId), total: 10000 });
    const payment = { _id: paymentId, driver_id: String(driverId), onride_id: String(rideId), payment_type: 'cash', payment_status: 'paid', baseprice: 10000, latra_credit_state: 'pending' };
    await Payments.collection.insertOne(payment);
    const ride = await Rides.findById(rideId).lean().exec();
    const results = await Promise.all(Array.from({ length: 8 }, () => reconcileCashRideLevy({ Driver, Rides, payment, ride })));
    assert.ok(results.every(r => r.status === 'recorded'));
    let driver = await Driver.findById(driverId).lean().exec();
    assert.equal(driver.walletmoney, 50);
    assert.equal(driver.latra_credit_entries.length, 1);
    await Rides.updateOne({ _id: rideId }, { $unset: { latra_levy: 1 } }).exec();
    const retry = await processCashLevyPayment({ Payments, Driver, Rides, payment });
    assert.equal(retry.state, 'recorded');
    assert.equal((await Rides.findById(rideId).lean().exec()).latra_levy, 50);
    driver = await Driver.findById(driverId).lean().exec();
    assert.equal(driver.walletmoney, 50);
    assert.equal((await Payments.findById(paymentId).lean().exec()).latra_credit_state, 'recorded');
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
