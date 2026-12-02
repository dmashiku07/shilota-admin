const test = require('node:test');
const assert = require('node:assert/strict');
const { decideLiveRoute } = require('../services/tollLiveRouteDecision');
const old = { status: 'calculated', amount: 300, matches: [{ id: 'bridge', amount: 300 }] };
test('a new route can add a verified toll without Driver intervention', () => {
  const next = { status: 'calculated', amount: 500, matches: [{ id: 'bridge', amount: 300 }, { id: 'new', amount: 200 }] };
  assert.deepEqual(decideLiveRoute(old, next), next);
});
test('does not infer whether a disappeared toll was crossed or avoided', () => {
  const result = decideLiveRoute(old, { status: 'no_known_tolls', amount: 0, matches: [] });
  assert.equal(result.status, 'crossing_unverified'); assert.equal(result.amount, null);
});
test('preserves unknown when route provider is unavailable', () => assert.equal(decideLiveRoute(old, null).amount, null));

test('a later update cannot silently turn an unverified crossing into zero', () => {
  const uncertain = decideLiveRoute(old, { status: 'no_known_tolls', amount: 0, matches: [] });
  assert.equal(decideLiveRoute(uncertain, { status: 'no_known_tolls', amount: 0, matches: [] }).amount, null);
});
