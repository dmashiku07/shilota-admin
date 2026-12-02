const test = require('node:test'); const assert = require('node:assert/strict');
const mongoose = require('mongoose'); const express = require('express'); const jwt = require('jsonwebtoken'); const config = require('../config');
const User = require('../schema/user'); const Category = require('../schema/categories'); const Bodytype = require('../schema/bodytypes'); const Admin = require('../models/admin');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';
test('toll quote is authenticated and unknown locations are not priced as zero', { skip: !uri }, async () => {
 if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Local test database required');
 await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
 const routing = require('../services/routeGeometryService'); routing.getRoadRoute = async () => '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
 const app = express(); app.use(express.json()); app.use('/api', require('../apiroutes/api'));
 const listener = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
 try {
  await mongoose.connection.dropDatabase(); const user = new mongoose.Types.ObjectId(), category = new mongoose.Types.ObjectId(), type = new mongoose.Types.ObjectId();
  await User.collection.insertOne({ _id: user, full_name: 'Test passenger' }); await Category.collection.insertOne({ _id: category, bodytypes: String(type) });
  await Bodytype.collection.insertOne({ _id: type, name: 'car' }); await Admin.collection.insertOne({ booking_fee: 500 });
  const url = `http://127.0.0.1:${listener.address().port}/api/tolls/quote`;
  const body = JSON.stringify({ user_id: String(user), category_id: String(category), pickup_lat: '-6.8', pickup_lng: '39.2', drop_lat: '-6.9', drop_lng: '39.3' });
  assert.equal((await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status, 401);
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `JWT ${jwt.sign({ _id: String(user) }, config.secret)}` }, body });
  const quote = await response.json(); assert.equal(quote.status, 'true'); assert.equal(quote.booking_fee, 500); assert.equal(quote.toll_fee, null); assert.equal(quote.toll_status, 'no_configured_tolls');
  const Toll = require('../schema/tolllocation');
  await Toll.collection.insertOne({ name: 'Test toll', status: 'active', latitude: 38.5, longitude: -120.2, radius_m: 50, rates: [{ vehicle_type: 'car', amount: 300 }] });
  const priced = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `JWT ${jwt.sign({ _id: String(user) }, config.secret)}` }, body })).json();
  assert.equal(priced.toll_fee, 300); assert.equal(priced.booking_fee, 500); assert.equal(priced.tolls[0].name, 'Test toll');
 } finally { await new Promise(resolve => listener.close(resolve)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
