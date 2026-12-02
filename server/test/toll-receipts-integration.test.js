const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';

test('both live receipt endpoints return the same recorded toll and total', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Local test database required');
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const User = require('../schema/user'), Driver = require('../schema/driver'), Category = require('../schema/categories'), Ride = require('../schema/rides');
  const user = new mongoose.Types.ObjectId(), driver = new mongoose.Types.ObjectId(), category = new mongoose.Types.ObjectId(), ride = new mongoose.Types.ObjectId();
  const app = express(); app.use(express.json());
  const listener = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
  try {
    await mongoose.connection.dropDatabase();
    await User.collection.insertOne({ _id: user, full_name: 'Test passenger' });
    await Driver.collection.insertOne({ _id: driver, full_name: 'Test driver', deletion_status: 0 });
    await Category.collection.insertOne({ _id: category, category_name: 'Test car', image: 'test.png' });
    await Ride.collection.insertOne({ _id: ride, user_id: String(user), driver_id: String(driver), category_id: String(category), ridestatus: 'completed', total: 10000, booking_fee: 500, toll_fee: 300, latra_levy: 50, final_ride_amount: 10800, ridestatusat: '1', toll_assessment: { status: 'calculated' } });
    const url = `http://127.0.0.1:${listener.address().port}`;
    async function send(path, id) {
      const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `JWT ${jwt.sign({ _id: String(id) }, config.secret)}` }, body: JSON.stringify({ user_id: String(id), onride_id: String(ride) }) });
      return response.json();
    }
    app.use('/api', require('../apiroutes/api'));
    const passenger = await send('/api/completeridedetails', user);
    app.use('/driverapi', require('../apiroutes/driverapi'));
    const driverReceipt = await send('/driverapi/completeridedetails', driver);
    for (const value of [passenger, driverReceipt]) {
      assert.equal(value.status, 'true'); assert.equal(value.booking_fee, 500); assert.equal(value.toll_fee, 300);
      assert.equal(value.latra_levy, 50); assert.equal(value.ride_total, 10800);
    }
  } finally { await new Promise(resolve => listener.close(resolve)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
