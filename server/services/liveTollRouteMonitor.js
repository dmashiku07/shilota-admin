const { automaticTollForRide } = require('./automaticTollForRide');
const { decideLiveRoute } = require('./tollLiveRouteDecision');

// Calls are throttled per ride; a DB compare-and-set avoids overwriting a newer
// ride state or a completion that occurred while the route provider was called.
function createLiveTollRouteMonitor({ rides, calculate = automaticTollForRide, clock = Date.now, intervalMs = 60000 }) {
  const running = new Set(), lastRun = new Map();
  return async function observe(ride, position) {
    const id = String(ride && ride._id || '');
    if (!id || ride.ridestatus !== 'onride' || !ride.toll_assessment || running.has(id)) return;
    const lat = Number(position && position.lat), lng = Number(position && position.lng), now = clock();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    if (lastRun.has(id) && now - lastRun.get(id) < intervalMs) return;
    // Preserve stop order until the application supplies which stops were passed.
    if (Array.isArray(ride.ride_stops) && ride.ride_stops.length) return;
    running.add(id); lastRun.set(id, now);
    try {
      const route = { category_id: ride.category_id, pickup_lat: lat, pickup_lng: lng, drop_lat: ride.drop_lat, drop_lng: ride.drop_lng, ride_stops: [] };
      const next = await calculate(route);
      const assessment = decideLiveRoute(ride.toll_assessment, next);
      await rides.updateOne({ _id: ride._id, ridestatus: 'onride', toll_assessment: ride.toll_assessment }, { $set: { toll_assessment: assessment, toll_fee: assessment.amount } }).exec();
    } finally { running.delete(id); if (lastRun.size > 10000) lastRun.delete(lastRun.keys().next().value); }
  };
}
module.exports = { createLiveTollRouteMonitor };
