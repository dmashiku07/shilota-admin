const test = require('node:test');
const assert = require('node:assert/strict');
const { rideChargeBreakdown, snapshotRecordedCharges } = require('../services/rideChargeBreakdown');

test('ride breakdown preserves recorded charges and distinguishes missing amounts from zero', () => {
  assert.deepEqual(rideChargeBreakdown({ total: 10000, booking_fee: 500, toll_fee: 0, latra_levy: 50 }), { fare: 10000, bookingFee: 500, tollFee: 0, latraLevy: 50 });
  assert.deepEqual(rideChargeBreakdown({ total: 10000 }), { fare: 10000, bookingFee: null, tollFee: null, latraLevy: null });
});

test('completion preserves actual trip charges, otherwise uses configured charges, and leaves missing charges unset', () => {
  assert.deepEqual(snapshotRecordedCharges({ booking_fee: 250, toll_fee: null }, { booking_fee: 500, toll_fee: 100 }), { booking_fee: 250, toll_fee: null });
  assert.deepEqual(snapshotRecordedCharges({ toll_fee: 100 }, { toll_fee: 200 }), { toll_fee: 100 });
  assert.deepEqual(snapshotRecordedCharges({}, {}), {});
  assert.deepEqual(snapshotRecordedCharges({ booking_fee: 0 }, { booking_fee: 500 }), { booking_fee: 0 });
});
