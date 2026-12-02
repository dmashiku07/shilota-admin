const test = require('node:test');
const assert = require('node:assert/strict');
const { createLiveTollRouteMonitor } = require('../services/liveTollRouteMonitor');
const old = { status: 'calculated', amount: 300, matches: [{ id: 'bridge', amount: 300 }] };
function fixture() {
 let update; const rides = { updateOne: (filter, value) => ({ exec: async () => { update = { filter, value }; } }) };
 const monitor = createLiveTollRouteMonitor({ rides, clock: () => 100000, calculate: async route => ({ status: 'calculated', amount: 500, matches: [...old.matches, { id: 'second', amount: 200 }] }) });
 return { monitor, getUpdate: () => update };
}
test('recalculates an active ride without Driver input', async () => {
 const { monitor, getUpdate } = fixture(); await monitor({ _id: 'ride', ridestatus: 'onride', category_id: 'car', drop_lat: -6.9, drop_lng: 39.2, toll_assessment: old }, { lat: -6.8, lng: 39.3 });
 assert.equal(getUpdate().value.$set.toll_fee, 500); assert.equal(getUpdate().filter.ridestatus, 'onride');
});
test('does not silently replace a multistop route with an incomplete route', async () => {
 const { monitor, getUpdate } = fixture(); await monitor({ _id: 'ride', ridestatus: 'onride', ride_stops: [{ lat: -6.8, lng: 39.2 }], toll_assessment: old }, { lat: -6.8, lng: 39.3 });
 assert.equal(getUpdate().value.$set.toll_fee, null);
 assert.equal(getUpdate().value.$set.toll_assessment.status, 'stops_unverified');
});

test('marks toll unavailable if routing fails instead of keeping a stale total', async () => {
 let update; const rides = { updateOne: (_filter, value) => ({ exec: async () => { update = value; } }) };
 const monitor = createLiveTollRouteMonitor({ rides, clock: () => 100000, calculate: async () => { throw new Error('provider failed'); } });
 await monitor({ _id: 'ride', ridestatus: 'onride', toll_assessment: old }, { lat: -6.8, lng: 39.3 });
 assert.equal(update.$set.toll_fee, null); assert.equal(update.$set.toll_assessment.status, 'route_unavailable');
});
