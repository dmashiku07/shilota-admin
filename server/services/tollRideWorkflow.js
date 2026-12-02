const crypto = require('crypto');
const { findTollsOnRoute } = require('./tollRouteMatching');

function prepareTollReview({ coordinates, locations, vehicleType, now = new Date() }) {
  if (!Array.isArray(coordinates) || coordinates.length > 10000) throw new Error('Invalid route size');
  const matches = findTollsOnRoute(coordinates, locations, vehicleType, now);
  const routeHash = crypto.createHash('sha256').update(JSON.stringify(coordinates)).digest('hex');
  return { route_hash: routeHash, vehicle_type: String(vehicleType || ''), matched_at: now, matches, status: matches.length ? 'pending' : 'unknown', coverage_complete: false };
}

function confirmTollReview(review, selections, previous = []) {
  if (!review || review.status !== 'pending' || !Array.isArray(selections)) throw new Error('A pending toll review is required');
  const selectedIds = selections.map(String);
  if (new Set(selectedIds).size !== selectedIds.length) throw new Error('A toll cannot be confirmed twice');
  const matches = review.matches || [];
  if (selectedIds.some(id => !matches.some(item => item.id === id))) throw new Error('Selected toll was not matched to this route');
  const confirmed = matches.filter(item => selectedIds.includes(item.id));
  if (confirmed.some(item => previous.some(entry => String(entry.id) === String(item.id)))) throw new Error('This toll has already been recorded; repeated crossings require manual review');
  if (confirmed.some(item => item.amount === null || !Number.isFinite(item.amount) || item.amount < 0)) throw new Error('The vehicle rate requires verification');
  const entries = previous.concat(confirmed);
  return { amount: Math.round(entries.reduce((total, item) => total + item.amount, 0) * 100) / 100, confirmed: entries };
}

function sameMatchedTolls(previous, next) {
  if (!previous || previous.vehicle_type !== next.vehicle_type) return false;
  const snapshot = review => (review.matches || []).map(item => ({ id: String(item.id), amount: item.amount })).sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify(snapshot(previous)) === JSON.stringify(snapshot(next));
}

module.exports = { prepareTollReview, confirmTollReview, sameMatchedTolls };
