// Route projections do not prove that an earlier toll was crossed. If a toll
// disappears after a reroute, keep that case unresolved instead of charging or
// erasing it on the basis of a potentially noisy GPS location.
function decideLiveRoute(previous, next) {
  if (!previous || !next || !Array.isArray(previous.matches) || !Array.isArray(next.matches)) {
    return { status: 'route_unavailable', amount: null, matches: [], coverage_complete: false };
  }
  if (previous.status === 'crossing_unverified') return { ...previous, amount: null, coverage_complete: false };
  const nextIds = new Set(next.matches.map(item => String(item.id)));
  const disappeared = previous.matches.filter(item => !nextIds.has(String(item.id)));
  if (disappeared.length) return { status: 'crossing_unverified', amount: null, matches: next.matches, previous_matches: disappeared, coverage_complete: false };
  return next;
}
module.exports = { decideLiveRoute };
