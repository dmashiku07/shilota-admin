const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../schema/user');
const Driver = require('../schema/driver');
const Rides = require('../schema/rides');
const Payments = require('../schema/payments');
const { runCashLevyBatch } = require('../services/cashLevyReconciliationWorker');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';

test('passenger cash-payment endpoint protects ownership and records the driver levy', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Only the local isolated test database is allowed');
  mongoose.set('useFindAndModify', false);
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const app = express();
  app.use(express.json());
  app.use('/api', require('../apiroutes/api'));
  const listener = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
  try {
    await mongoose.connection.dropDatabase();
    const driverId = new mongoose.Types.ObjectId(), otherId = new mongoose.Types.ObjectId(), rideId = new mongoose.Types.ObjectId(), passengerId = new mongoose.Types.ObjectId();
    await Driver.collection.insertOne({ _id: driverId, walletmoney: 100, latra_credit_entries: [] });
    await User.collection.insertMany([{ _id: passengerId, full_name: 'Test Passenger', email: 'passenger@example.test', password: 'test' }, { _id: otherId, full_name: 'Other Passenger', email: 'other@example.test', password: 'test' }]);
    await Rides.collection.insertOne({ _id: rideId, user_id: String(passengerId), driver_id: String(driverId), type: 'now', payment_type: 'cash', category_id: 'test', pickup_location: 'A', pickup_lat: '1', pickup_lng: '1', drop_location: 'B', drop_lat: '2', drop_lng: '2', ridestatus: 'completed', total: 10000, baseprice: 10000, final_ride_amount: 10000 });
    const body = { user_id: String(passengerId), driver_id: String(driverId), onride_id: String(rideId), amount: '10000', iswallet: '0' };
    async function submit(id, data) {
      const token = jwt.sign({ _id: String(id) }, config.secret);
      const response = await fetch(`http://127.0.0.1:${listener.address().port}/api/paybycash`, { method: 'POST', headers: { authorization: `JWT ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(data) });
      return response.json();
    }
    assert.notEqual((await submit(otherId, body)).status, 'true');
    assert.notEqual((await submit(passengerId, { ...body, driver_id: String(otherId) })).status, 'true');
    assert.equal(await Payments.countDocuments({}).exec(), 0);
    assert.equal((await submit(passengerId, body)).status, 'true');
    assert.equal((await submit(passengerId, body)).status, 'true');
    assert.equal(await Payments.countDocuments({}).exec(), 1);
    await runCashLevyBatch({ Payments, Driver, Rides, now: new Date(Date.now() + 1000) });
    assert.equal((await Driver.findById(driverId).lean().exec()).walletmoney, 50);
    assert.equal((await Rides.findById(rideId).lean().exec()).latra_levy, 50);
  } finally {
    await new Promise(resolve => listener.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
