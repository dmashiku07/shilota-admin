const test = require('node:test');
const assert = require('node:assert/strict');
const { mergeRouteAssessment } = require('../services/tollRouteChange');
const crossed = [{ id: 'bridge', name: 'Bridge', amount: 300 }];
test('keeps crossed toll and removes a no longer selected future toll', () => {
  const result = mergeRouteAssessment(crossed, { amount: 0, matches: [] });
  assert.equal(result.amount, 300); assert.deepEqual(result.matches.map(x => x.id), ['bridge']);
});
test('does not double charge a toll still on the remaining route', () => {
  const result = mergeRouteAssessment(crossed, { amount: 300, matches: crossed });
  assert.equal(result.amount, 300);
});
test('adds a new known toll and avoids guessing when its rate is unavailable', () => {
  assert.equal(mergeRouteAssessment(crossed, { amount: 200, matches: [{ id: 'other', amount: 200 }] }).amount, 500);
  assert.equal(mergeRouteAssessment(crossed, { amount: null, matches: [{ id: 'other', amount: null }] }).amount, null);
});
