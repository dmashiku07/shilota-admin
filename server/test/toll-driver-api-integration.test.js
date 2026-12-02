const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const Driver = require('../schema/driver');
const Vehicle = require('../schema/vehicles');
const Ride = require('../schema/rides');
const Toll = require('../schema/tolllocation');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';

test('only the assigned driver can confirm a matching toll for an active ride', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Local test database required');
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const app = express(); app.use(express.json()); app.use('/driverapi', require('../apiroutes/driverapi'));
  const listener = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    await mongoose.connection.dropDatabase();
    const driver = new mongoose.Types.ObjectId(), other = new mongoose.Types.ObjectId(), ride = new mongoose.Types.ObjectId(), toll = new mongoose.Types.ObjectId();
    await Driver.collection.insertMany([{ _id: driver, deletion_status: 0, email: 'driver@example.test' }, { _id: other, deletion_status: 0, email: 'other@example.test' }]);
    await Vehicle.collection.insertOne({ user_id: String(driver), body_type: 'car' });
    await Ride.collection.insertOne({ _id: ride, driver_id: String(driver), ridestatus: 'onride', toll_fee: null });
    await Toll.collection.insertOne({ _id: toll, name: 'Test toll', latitude: -6.859, longitude: 39.3, radius_m: 50, status: 'active', rates: [{ vehicle_type: 'car', amount: 300 }] });
    const send = async (id, path, body) => fetch(`http://127.0.0.1:${listener.address().port}/driverapi/tolls/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `JWT ${jwt.sign({ _id: String(id) }, config.secret)}` }, body: JSON.stringify(body) });
    const body = { onride_id: String(ride), coordinates: [[39.299, -6.859], [39.301, -6.859]] };
    assert.equal((await send(other, 'review', body)).status, 404);
    const review = await (await send(driver, 'review', body)).json();
    assert.equal(review.review.matches[0].amount, 300);
    const confirmed = await (await send(driver, 'confirm', { onride_id: String(ride), route_hash: review.review.route_hash, selections: [String(toll)] })).json();
    assert.equal(confirmed.toll_fee, 300);
    assert.equal((await Ride.findById(ride).lean().exec()).toll_fee, 300);
    assert.equal((await send(driver, 'confirm', { onride_id: String(ride), route_hash: review.review.route_hash, selections: [String(toll)] })).status, 400);
    const reroute = await (await send(driver, 'review', { onride_id: String(ride), coordinates: [[39.4, -6.8], [39.5, -6.8]] })).json();
    assert.equal(reroute.review.status, 'unknown');
    assert.equal((await Ride.findById(ride).lean().exec()).toll_fee, 300);
  } finally { await new Promise(resolve => listener.close(resolve)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
