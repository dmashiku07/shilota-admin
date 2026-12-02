const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const Admin = require('../models/admin');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';

test('only a verified admin may set non-negative ride charge defaults', { skip: !uri }, async () => {
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Only the isolated local test database is allowed');
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const app = express(); app.use(express.json()); app.use('/admin', require('../routes/user'));
  const listener = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
  try {
    await mongoose.connection.dropDatabase();
    const id = new mongoose.Types.ObjectId();
    await Admin.collection.insertOne({ _id: id, username: 'test@example.test' });
    const token = jwt.sign({ data: { _id: String(id), role: 'admin' } }, config.secret);
    async function submit(body, authorization) {
      return fetch(`http://127.0.0.1:${listener.address().port}/admin/setting/${id}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, body: JSON.stringify(body) });
    }
    assert.equal((await submit({ booking_fee: 500 })).status, 403);
    assert.equal((await submit({ booking_fee: -1 }, `JWT ${token}`)).status, 400);
    const response = await submit({ booking_fee: 500, toll_fee: null }, `JWT ${token}`);
    assert.equal((await response.json()).success, true);
    const admin = await Admin.findById(id).lean().exec();
    assert.equal(admin.booking_fee, 500);
    assert.equal(admin.toll_fee == null, true);
  } finally {
    await new Promise(resolve => listener.close(resolve));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  }
});
