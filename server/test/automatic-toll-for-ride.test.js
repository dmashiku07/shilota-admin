const test = require('node:test');
const assert = require('node:assert/strict');
const { automaticTollForRide, decodeRoute } = require('../services/automaticTollForRide');
const encoded = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
const dependencies = {
  category: async () => ({ bodytypes: 'body-type-id' }), bodytype: async () => ({ name: 'car' }),
  locations: async () => [{ _id: '1', name: 'Toll', status: 'active', latitude: 38.5, longitude: -120.2, radius_m: 50, rates: [{ vehicle_type: 'car', amount: 300 }] }],
  route: async () => encoded
};
test('decodes the routing service polyline', () => assert.deepEqual(decodeRoute(encoded)[0], [-120.2, 38.5]));
test('calculates a known Admin rate from the ride vehicle category', async () => {
  const result = await automaticTollForRide({ category_id: 'category-id' }, dependencies);
  assert.equal(result.amount, 300); assert.equal(result.status, 'calculated');
});
test('does not invent an amount without configured locations or a vehicle type', async () => {
  assert.equal((await automaticTollForRide({}, { ...dependencies, locations: async () => [] })).amount, null);
  assert.equal((await automaticTollForRide({}, { ...dependencies, bodytype: async () => null })).amount, null);
});
test('rejects malformed route geometry', () => assert.throws(() => decodeRoute('_')));
