const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const Admin = require('../models/admin');
const TollLocation = require('../schema/tolllocation');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';

test('admin toll management requires authorization and never activates unverified locations', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Local test database required');
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const app = express(); app.use(express.json()); app.use('/tolls', require('../routes/tollRoutes'));
  const listener = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
  try {
    await mongoose.connection.dropDatabase();
    const id = new mongoose.Types.ObjectId(); await Admin.collection.insertOne({ _id: id, username: 'test@example.test' });
    const token = jwt.sign({ data: { _id: String(id), role: 'admin' } }, config.secret);
    const send = (method, path, data, authorization) => fetch(`http://127.0.0.1:${listener.address().port}/tolls${path}`, { method, headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
    const draft = { name: 'Draft location', latitude: -6.859, longitude: 39.3, status: 'draft', verified_at: null, rates: [{ vehicle_type: 'Custom van', amount: 300, effective_from: null, effective_until: null }] };
    const savedResponse = await send('POST', '/locations', draft, `JWT ${token}`);
    assert.equal(savedResponse.status, 201); const saved = await savedResponse.json();
    assert.equal(saved.location.name, 'Draft location'); assert.equal(saved.location.rates[0].vehicle_type, 'Custom van');
    const listed = await (await send('GET', '/locations', null, `JWT ${token}`)).json();
    assert.equal(listed.locations.length, 1); assert.equal(listed.locations[0]._id, saved.location._id);
    const vehicleTypes = await send('GET', '/vehicle-types', null, `JWT ${token}`); assert.equal(vehicleTypes.status, 200);
    assert.equal((await send('GET', '/search?q=Dar', null)).status, 403);
    const request = require('request'); const originalGet = request.get; const originalKey = process.env.GEOAPIFY_API_KEY;
    try {
      process.env.GEOAPIFY_API_KEY = 'test-only-key';
      request.get = (options, callback) => { assert.equal(options.qs.filter, 'countrycode:tz'); callback(null, { statusCode: 200 }, { results: [{ formatted: 'Test place', lat: -6.8, lon: 39.2 }] }); };
      const search = await (await send('GET', '/search?q=Dar', null, `JWT ${token}`)).json();
      assert.equal(search.places[0].label, 'Test place'); assert.equal(search.places[0].latitude, -6.8);
      assert.equal(JSON.stringify(search).includes('test-only-key'), false);
    } finally { request.get = originalGet; if (originalKey == null) delete process.env.GEOAPIFY_API_KEY; else process.env.GEOAPIFY_API_KEY = originalKey; }

    const payload = { name: 'Test toll', latitude: -6.859, longitude: 39.3, status: 'active', rates: [] };
    assert.equal((await send('POST', '/locations', payload)).status, 403);
    assert.equal((await send('POST', '/locations', payload, `JWT ${token}`)).status, 400);
    const created = await (await send('POST', '/locations', { ...payload, location_source: 'Test', verified_at: '2026-12-01' }, `JWT ${token}`)).json();
    assert.equal(created.location.status, 'active');
    const changed = await (await send('PUT', `/locations/${created.location._id}`, { latitude: -6.86 }, `JWT ${token}`)).json();
    assert.equal(changed.location.status, 'draft');
    assert.equal(changed.location.verified_at, null);
    const reactivated = await (await send('PUT', `/locations/${created.location._id}`, { latitude: -6.861, status: 'active', location_source: 'Verified source', verified_at: '2026-12-01' }, `JWT ${token}`)).json();
    assert.equal(reactivated.location.status, 'active');
    assert.equal(reactivated.location.latitude, -6.861);
    const altered = await (await send('PUT', `/locations/${created.location._id}`, { latitude: -6.862 }, `JWT ${token}`)).json();
    assert.equal(altered.location.status, 'draft');
    assert.equal(await TollLocation.countDocuments({ status: 'active' }).exec(), 0);
  } finally { await new Promise(resolve => listener.close(resolve)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
