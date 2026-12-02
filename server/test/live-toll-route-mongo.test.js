const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Ride = require('../schema/rides');
const { createLiveTollRouteMonitor } = require('../services/liveTollRouteMonitor');
const uri = process.env.SHILOTA_TEST_MONGO_URI || '';
test('updates only an active ride when its old assessment is unchanged', { skip: !uri }, async () => {
 if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/shilota_latra_isolated_test$/.test(uri)) throw new Error('Local test database required');
 await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
 try {
  await mongoose.connection.dropDatabase();
  const id = new mongoose.Types.ObjectId(), old = { status: 'calculated', amount: 300, matches: [{ id: 'one', amount: 300 }] };
  await Ride.collection.insertOne({ _id: id, ridestatus: 'onride', category_id: 'category', drop_lat: '-6.9', drop_lng: '39.3', toll_fee: 300, toll_assessment: old });
  const ride = await Ride.findById(id).exec();
  const monitor = createLiveTollRouteMonitor({ rides: Ride, clock: () => 100000, calculate: async () => ({ status: 'calculated', amount: 500, matches: [...old.matches, { id: 'two', amount: 200 }] }) });
  await monitor(ride, { lat: -6.8, lng: 39.2 });
  const updated = await Ride.findById(id).lean().exec();
  assert.equal(updated.toll_fee, 500); assert.equal(updated.toll_assessment.matches.length, 2);
 } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
