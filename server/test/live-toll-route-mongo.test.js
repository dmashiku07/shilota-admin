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
  const multiId = new mongoose.Types.ObjectId();
  await Ride.collection.insertOne({ _id: multiId, ridestatus: 'onride', category_id: 'category', drop_lat: '-6.9', drop_lng: '39.3', ride_stops: [{ sequence: 1, lat: '-6.8', lng: '39.2' }, { sequence: 2, lat: '-6.81', lng: '39.21' }], toll_fee: 300, toll_assessment: old });
  let now = 100000; const requests = [];
  const multi = createLiveTollRouteMonitor({ rides: Ride, clock: () => now, intervalMs: 0, calculate: async route => { requests.push(route); return { status: 'calculated', amount: 300, matches: old.matches }; } });
  await multi(await Ride.findById(multiId).exec(), { lat: -6.8, lng: 39.2 });
  now += 5000;
  await multi(await Ride.findById(multiId).exec(), { lat: -6.8, lng: 39.2 });
  const tracked = await Ride.findById(multiId).lean().exec();
  assert.equal(tracked.toll_stop_progress.index, 1);
  assert.equal(requests[0].ride_stops.length, 2); assert.equal(requests[1].ride_stops.length, 1);
 } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
