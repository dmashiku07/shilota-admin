const { automaticTollForRide } = require('./automaticTollForRide');
const { decideLiveRoute } = require('./tollLiveRouteDecision');
const { advanceStopProgress, remainingStops } = require('./tollStopProgress');

// Calls are throttled per ride; a DB compare-and-set avoids overwriting a newer
// ride state or a completion that occurred while the route provider was called.
function createLiveTollRouteMonitor({ rides, calculate = automaticTollForRide, clock = Date.now, intervalMs = 60000 }) {
  const running = new Set(), lastRun = new Map();
  return async function observe(ride, position) {
    const id = String(ride && ride._id || '');
    if (!id || ride.ridestatus !== 'onride' || !ride.toll_assessment || running.has(id)) return;
    const lat = Number(position && position.lat), lng = Number(position && position.lng), now = clock();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    running.add(id);
    try {
      const stops = Array.isArray(ride.ride_stops) ? ride.ride_stops : [];
      let progress = ride.toll_stop_progress || null;
      if (stops.length) {
        const nextProgress = advanceStopProgress(stops, progress, { lat, lng }, now);
        const result = await rides.updateOne({ _id: ride._id, ridestatus: 'onride', toll_stop_progress: progress }, { $set: { toll_stop_progress: nextProgress } }).exec();
        if (result && (result.matchedCount === 0 || result.n === 0)) return;
        progress = nextProgress;
      }
      if (lastRun.has(id) && now - lastRun.get(id) < intervalMs) return;
      lastRun.set(id, now);
      let assessment;
      if (progress && progress.status === 'location_unavailable') {
        assessment = { ...ride.toll_assessment, status: 'stops_unverified', amount: null, coverage_complete: false };
      } else {
        try {
          const route = { category_id: ride.category_id, pickup_lat: lat, pickup_lng: lng, drop_lat: ride.drop_lat, drop_lng: ride.drop_lng, ride_stops: remainingStops(stops, progress) };
          assessment = decideLiveRoute(ride.toll_assessment, await calculate(route));
        } catch (_) {
          assessment = { ...ride.toll_assessment, status: ride.toll_assessment.status === 'crossing_unverified' ? 'crossing_unverified' : 'route_unavailable', amount: null, coverage_complete: false };
        }
      }
      await rides.updateOne({ _id: ride._id, ridestatus: 'onride', toll_assessment: ride.toll_assessment }, { $set: { toll_assessment: assessment, toll_fee: assessment.amount } }).exec();
    } finally { running.delete(id); if (lastRun.size > 10000) lastRun.delete(lastRun.keys().next().value); }
  };
}
module.exports = { createLiveTollRouteMonitor };
