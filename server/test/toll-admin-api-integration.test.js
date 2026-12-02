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
    const payload = { name: 'Test toll', latitude: -6.859, longitude: 39.3, status: 'active', rates: [] };
    assert.equal((await send('POST', '/locations', payload)).status, 403);
    assert.equal((await send('POST', '/locations', payload, `JWT ${token}`)).status, 400);
    const created = await (await send('POST', '/locations', { ...payload, location_source: 'Test', verified_at: '2026-12-01' }, `JWT ${token}`)).json();
    assert.equal(created.location.status, 'active');
    const changed = await (await send('PUT', `/locations/${created.location._id}`, { latitude: -6.86 }, `JWT ${token}`)).json();
    assert.equal(changed.location.status, 'draft');
    assert.equal(changed.location.verified_at, null);
    assert.equal(await TollLocation.countDocuments({ status: 'active' }).exec(), 0);
  } finally { await new Promise(resolve => listener.close(resolve)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
