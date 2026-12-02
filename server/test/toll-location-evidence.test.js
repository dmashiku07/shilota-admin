const test = require('node:test');
const assert = require('node:assert/strict');
const { segmentEvidence } = require('../services/tollLocationEvidence');
const toll = { _id: 'bridge', status: 'active', longitude: 39.3, latitude: -6.859, radius_m: 30 };
test('reports a nearby observed segment as estimated evidence', () => {
  const result = segmentEvidence({ lat: -6.859, lng: 39.2999, time: 1000 }, { lat: -6.859, lng: 39.3001, time: 2000 }, [toll]);
  assert.equal(result.status, 'estimated'); assert.deepEqual(result.matched, ['bridge']);
});
test('does not infer a crossing over a GPS gap', () => {
  const result = segmentEvidence({ lat: -6.859, lng: 39.29, time: 1000 }, { lat: -6.859, lng: 39.31, time: 2000 }, [toll]);
  assert.equal(result.status, 'unreliable_position'); assert.deepEqual(result.matched, []);
});
test('does not infer crossing from stale or missing location', () => {
  assert.equal(segmentEvidence(null, {}, [toll]).status, 'missing_position');
  assert.equal(segmentEvidence({ lat: 1, lng: 1, time: 1 }, { lat: 1, lng: 1, time: 40000 }, [toll]).status, 'unreliable_position');
});
