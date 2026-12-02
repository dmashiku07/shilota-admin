const EARTH_RADIUS_M = 6371000;
const radians = value => value * Math.PI / 180;

// Distance to a short road segment in a locally projected metric plane.
function distanceToSegment(point, a, b) {
  const cosLat = Math.cos(radians(point[1]));
  const scaleX = EARTH_RADIUS_M * Math.PI / 180 * cosLat;
  const scaleY = EARTH_RADIUS_M * Math.PI / 180;
  const ax = (a[0] - point[0]) * scaleX, ay = (a[1] - point[1]) * scaleY;
  const bx = (b[0] - point[0]) * scaleX, by = (b[1] - point[1]) * scaleY;
  const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy;
  const t = length2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function validCoordinate(c) {
  return Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;
}

function findTollsOnRoute(coordinates, tolls, vehicleType, at = new Date()) {
  if (!Array.isArray(coordinates) || coordinates.length < 2 || !coordinates.every(validCoordinate)) throw new Error('A valid route geometry is required');
  return (tolls || []).filter(toll => toll.status === 'active' && Number.isFinite(toll.longitude) && Number.isFinite(toll.latitude) &&
    coordinates.slice(1).some((point, i) => distanceToSegment([toll.longitude, toll.latitude], coordinates[i], point) <= (toll.radius_m || 100)))
    .map(toll => {
      const rates = (toll.rates || []).filter(item => String(item.vehicle_type || '').trim().toLowerCase() === String(vehicleType || '').trim().toLowerCase() &&
        (!item.effective_from || new Date(item.effective_from) <= at) && (!item.effective_until || new Date(item.effective_until) >= at));
      const amount = rates.length === 1 && Number.isFinite(rates[0].amount) ? rates[0].amount : null;
      return { id: String(toll._id || ''), name: toll.name, amount, requires_confirmation: true };
    });
}

module.exports = { distanceToSegment, findTollsOnRoute };
