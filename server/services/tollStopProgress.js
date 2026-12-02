const { distanceToSegment } = require('./tollRouteMatching');

// Two recent observations near the next stop suggest a visit. This is an
// estimate: GPS proximity is not proof that a stop or toll was crossed.
function advanceStopProgress(stops, previous, position, time) {
  const sorted = (Array.isArray(stops) ? stops : []).slice().sort((a, b) => Number(a.sequence || 0) - Number(b.sequence || 0));
  let index = Math.max(0, Math.min(sorted.length, Number.isInteger(previous && previous.index) ? previous.index : 0));
  const current = sorted[index];
  if (!current) return { index, near_at: null, status: 'complete' };
  const lat = Number(current.lat || current.latitude), lng = Number(current.lng || current.longitude);
  const observedLat = Number(position && position.lat), observedLng = Number(position && position.lng);
  if (![lat, lng, observedLat, observedLng, time].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || Math.abs(observedLat) > 90 || Math.abs(observedLng) > 180) return { index, near_at: null, status: 'location_unavailable' };
  const distance = distanceToSegment([lng, lat], [observedLng, observedLat], [observedLng, observedLat]);
  if (distance > 50) return { index, near_at: null, status: 'approaching' };
  const near = Number(previous && previous.near_at);
  if (previous && previous.index === index && previous.near_at != null && Number.isFinite(near) && time > near && time - near <= 30000) {
    index += 1;
    return { index, near_at: null, status: index === sorted.length ? 'complete' : 'approaching' };
  }
  return { index, near_at: time, status: 'near_stop' };
}
function remainingStops(stops, progress) {
  const sorted = (Array.isArray(stops) ? stops : []).slice().sort((a,b) => Number(a.sequence || 0) - Number(b.sequence || 0));
  const index = Number.isInteger(progress && progress.index) ? progress.index : 0;
  return sorted.slice(Math.max(0, Math.min(sorted.length, index)));
}
module.exports = { advanceStopProgress, remainingStops };
