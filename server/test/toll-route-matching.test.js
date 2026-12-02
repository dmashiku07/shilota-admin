const test = require('node:test');
const assert = require('node:assert/strict');
const { findTollsOnRoute } = require('../services/tollRouteMatching');
const route = [[39.299, -6.859], [39.301, -6.859]];
const toll = { _id: 't', name: 'Test toll', status: 'active', longitude: 39.3, latitude: -6.859, radius_m: 50, rates: [{ vehicle_type: 'car', amount: 300 }] };

test('matches the road segment rather than just the endpoints and selects the vehicle rate', () => {
  assert.deepEqual(findTollsOnRoute(route, [toll], 'car'), [{ id: 't', name: 'Test toll', amount: 300, requires_confirmation: true }]);
  assert.equal(findTollsOnRoute(route, [toll], 'motorcycle')[0].amount, null);
  assert.equal(findTollsOnRoute(route, [{ ...toll, rates: [toll.rates[0], toll.rates[0]] }], 'car')[0].amount, null);
});
test('does not match inactive or distant tolls and rejects invalid routes', () => {
  assert.deepEqual(findTollsOnRoute(route, [{ ...toll, status: 'draft' }, { ...toll, latitude: -6.87 }], 'car'), []);
  assert.throws(() => findTollsOnRoute([[0, 0]], [toll], 'car'));
});
