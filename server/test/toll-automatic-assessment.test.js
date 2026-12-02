const test = require('node:test');
const assert = require('node:assert/strict');
const { assessTolls } = require('../services/tollAutomaticAssessment');
const coordinates = [[39.299, -6.859], [39.301, -6.859]];
const location = { _id: 't', name: 'Test', status: 'active', longitude: 39.3, latitude: -6.859, radius_m: 50, rates: [{ vehicle_type: 'car', amount: 300 }] };
test('applies an admin rate without driver confirmation', () => {
  const result = assessTolls({ coordinates, locations: [location], vehicleType: 'car' });
  assert.equal(result.status, 'calculated'); assert.equal(result.amount, 300);
});
test('does not invent an amount when vehicle rate is unavailable', () => {
  const result = assessTolls({ coordinates, locations: [location], vehicleType: 'motorcycle' });
  assert.equal(result.status, 'rate_unavailable'); assert.equal(result.amount, null);
});
test('marks known coverage as incomplete for an unmatched route', () => {
  const result = assessTolls({ coordinates, locations: [], vehicleType: 'car' });
  assert.equal(result.status, 'no_known_tolls'); assert.equal(result.coverage_complete, false);
});
