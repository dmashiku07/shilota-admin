const Categories = require('../schema/categories');
const Bodytypes = require('../schema/bodytypes');
const TollLocation = require('../schema/tolllocation');
const { getRoadRoute } = require('./routeGeometryService');
const { assessTolls } = require('./tollAutomaticAssessment');

function decodeRoute(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 200000) throw new Error('Invalid route');
  let i = 0, lat = 0, lng = 0; const result = [];
  function number() {
    let result = 0, shift = 0, value;
    do {
      if (i >= encoded.length || shift > 30) throw new Error('Invalid route');
      value = encoded.charCodeAt(i++) - 63;
      if (value < 0 || value > 63) throw new Error('Invalid route');
      result |= (value & 31) << shift; shift += 5;
    } while (value >= 32);
    return (result & 1) ? ~(result >> 1) : result >> 1;
  }
  while (i < encoded.length) {
    lat += number(); lng += number(); result.push([lng / 1e5, lat / 1e5]);
    if (result.length > 10000) throw new Error('Route too long');
  }
  if (result.length < 2) throw new Error('Invalid route');
  return result;
}

async function automaticTollForRide(ride, deps = {}) {
  const category = await (deps.category || (id => Categories.findById(id).lean().exec()))(ride.category_id);
  if (!category || !category.bodytypes) return { status: 'vehicle_type_unavailable', amount: null, matches: [], coverage_complete: false };
  const bodytype = await (deps.bodytype || (id => Bodytypes.findById(id).lean().exec()))(category.bodytypes);
  if (!bodytype || !bodytype.name) return { status: 'vehicle_type_unavailable', amount: null, matches: [], coverage_complete: false };
  const locations = await (deps.locations || (() => TollLocation.find({ status: 'active' }).lean().exec()))();
  if (!locations.length) return { status: 'no_configured_tolls', amount: null, matches: [], coverage_complete: false };
  const geometry = await (deps.route || getRoadRoute)(ride);
  return assessTolls({ coordinates: decodeRoute(geometry), locations, vehicleType: bodytype.name });
}
module.exports = { automaticTollForRide, decodeRoute };
