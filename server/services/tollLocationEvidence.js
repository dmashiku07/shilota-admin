const { distanceToSegment } = require('./tollRouteMatching');

// GPS gaps cannot establish which road was used. These limits are deliberately
// conservative and signal uncertainty rather than assuming a toll was crossed.
function segmentEvidence(previous, current, locations) {
  if (!previous || !current) return { status: 'missing_position', matched: [] };
  const a = [Number(previous.lng), Number(previous.lat)], b = [Number(current.lng), Number(current.lat)];
  const valid = p => p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const age = Number(current.time) - Number(previous.time);
  if (!valid(a) || !valid(b) || !Number.isFinite(age) || age <= 0 || age > 30000) return { status: 'unreliable_position', matched: [] };
  const length = distanceToSegment(a, b, b);
  if (length > 250) return { status: 'unreliable_position', matched: [] };
  const matched = (locations || []).filter(t => t.status === 'active' && Number.isFinite(t.longitude) && Number.isFinite(t.latitude) && distanceToSegment([t.longitude, t.latitude], a, b) <= (t.radius_m || 100)).map(t => String(t._id));
  return { status: 'estimated', matched };
}
module.exports = { segmentEvidence };
