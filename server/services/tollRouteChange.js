// Preserve tolls already recorded as crossed when the remaining route changes.
// A future route match is only a projection; it does not prove a crossing.
function mergeRouteAssessment(crossed, remaining) {
  if (!Array.isArray(crossed) || !remaining || !Array.isArray(remaining.matches)) throw new Error('Invalid toll assessment');
  const merged = new Map();
  for (const item of crossed) {
    if (!item || !item.id || !Number.isFinite(item.amount) || item.amount < 0) throw new Error('Invalid crossed toll');
    merged.set(String(item.id), { id: String(item.id), name: item.name, amount: item.amount, crossed: true });
  }
  for (const item of remaining.matches) {
    if (!item || !item.id) throw new Error('Invalid matched toll');
    if (!merged.has(String(item.id))) merged.set(String(item.id), { ...item, id: String(item.id), crossed: false });
  }
  const matches = Array.from(merged.values());
  const unknown = remaining.amount === null || matches.some(item => item.amount === null || !Number.isFinite(item.amount));
  return { status: unknown ? 'rate_unavailable' : matches.length ? 'calculated' : 'no_known_tolls',
    amount: unknown ? null : Math.round(matches.reduce((sum, item) => sum + item.amount, 0) * 100) / 100,
    matches, coverage_complete: false };
}
module.exports = { mergeRouteAssessment };
