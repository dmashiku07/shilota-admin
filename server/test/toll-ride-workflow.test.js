const test = require('node:test');
const assert = require('node:assert/strict');
const { prepareTollReview, confirmTollReview, sameMatchedTolls } = require('../services/tollRideWorkflow');
const coordinates = [[39.299, -6.859], [39.301, -6.859]];
const location = { _id: 'bridge', name: 'Test bridge', latitude: -6.859, longitude: 39.3, radius_m: 50, status: 'active', rates: [{ vehicle_type: 'car', amount: 300 }] };

test('driver confirms only the server-matched vehicle rate, not a client-supplied price', () => {
  const review = prepareTollReview({ coordinates, locations: [location], vehicleType: 'car' });
  assert.equal(review.status, 'pending');
  assert.equal(review.coverage_complete, false);
  assert.equal(confirmTollReview(review, ['bridge']).amount, 300);
  assert.throws(() => confirmTollReview(review, ['bridge', 'bridge']));
  assert.throws(() => confirmTollReview(review, ['other']));
});

test('GPS movement does not invalidate confirmation unless the matched toll or rate changes', () => {
  const first = prepareTollReview({ coordinates, locations: [location], vehicleType: 'car' });
  const shifted = prepareTollReview({ coordinates: [[39.2991, -6.859], [39.301, -6.859]], locations: [location], vehicleType: 'car' });
  assert.equal(sameMatchedTolls(first, shifted), true);
  const changed = prepareTollReview({ coordinates, locations: [{ ...location, rates: [{ vehicle_type: 'car', amount: 400 }] }], vehicleType: 'car' });
  assert.equal(sameMatchedTolls(first, changed), false);
});

test('unknown and ambiguous rates cannot become a confirmed charge', () => {
  const review = prepareTollReview({ coordinates, locations: [location], vehicleType: 'motorcycle' });
  assert.throws(() => confirmTollReview(review, ['bridge']), /requires verification/);
  const noMatch = prepareTollReview({ coordinates, locations: [], vehicleType: 'car' });
  assert.equal(noMatch.status, 'unknown');
  assert.throws(() => confirmTollReview(noMatch, []));
});

test('a toll already recorded as paid remains in the total after a route change', () => {
  const prior = [{ id: 'old', name: 'Previously paid', amount: 100 }];
  const review = prepareTollReview({ coordinates, locations: [location], vehicleType: 'car' });
  const result = confirmTollReview(review, ['bridge'], prior);
  assert.equal(result.amount, 400);
  assert.throws(() => confirmTollReview(review, ['bridge'], result.confirmed), /already been recorded/);
});
