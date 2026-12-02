const { findTollsOnRoute } = require('./tollRouteMatching');

// Missing or ambiguous rates are unknown, not a zero-cost toll.
function assessTolls({ coordinates, locations, vehicleType, at = new Date() }) {
  const matches = findTollsOnRoute(coordinates, locations, vehicleType, at)
    .map(({ requires_confirmation, ...match }) => match);
  const missingRate = matches.some(match => match.amount === null);
  return {
    status: missingRate ? 'rate_unavailable' : matches.length ? 'calculated' : 'no_known_tolls',
    amount: missingRate ? null : Math.round(matches.reduce((sum, match) => sum + match.amount, 0) * 100) / 100,
    matches,
    coverage_complete: false
  };
}
module.exports = { assessTolls };
