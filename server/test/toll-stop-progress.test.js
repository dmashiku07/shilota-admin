const test = require('node:test'); const assert = require('node:assert/strict');
const { advanceStopProgress, remainingStops } = require('../services/tollStopProgress');
const stops = [{ sequence: 2, lat: '-6.82', lng: '39.22' }, { sequence: 1, lat: '-6.81', lng: '39.21' }];
test('tracks ordered stops only after two recent nearby positions', () => {
  const first = advanceStopProgress(stops, null, { lat: -6.81, lng: 39.21 }, 1000);
  assert.equal(first.index, 0); assert.equal(first.status, 'near_stop');
  const second = advanceStopProgress(stops, first, { lat: -6.81, lng: 39.21 }, 5000);
  assert.equal(second.index, 1); assert.equal(remainingStops(stops, second)[0].sequence, 2);
});
test('does not assume a stop was visited after a long GPS gap', () => {
  const first = advanceStopProgress(stops, null, { lat: -6.81, lng: 39.21 }, 1000);
  assert.equal(advanceStopProgress(stops, first, { lat: -6.81, lng: 39.21 }, 60000).index, 0);
});
test('does not mark an out-of-order or invalid stop visited', () => {
  assert.equal(advanceStopProgress(stops, null, { lat: -6.82, lng: 39.22 }, 1000).index, 0);
  assert.equal(advanceStopProgress([{ lat: 'bad', lng: '39' }], null, { lat: -6.8, lng: 39 }, 1000).status, 'location_unavailable');
});
