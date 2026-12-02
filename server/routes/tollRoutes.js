const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const Admin = require('../models/admin');
const TollLocation = require('../schema/tolllocation');
const { findTollsOnRoute } = require('../services/tollRouteMatching');
const Bodytypes = require('../schema/bodytypes');
const request = require('request');
const router = express.Router();

async function requireAdmin(req, res, next) {
  try {
    const token = String(req.headers.authorization || '').replace(/^JWT\s+/i, '');
    const decoded = jwt.verify(token, config.secret);
    const actor = decoded && (decoded.data || decoded);
    if (!actor || actor.role !== 'admin' || !actor._id || !await Admin.findById(actor._id).lean().exec()) return res.status(403).json({ success: false, message: 'Admin authorization required' });
    return next();
  } catch (_) { return res.status(403).json({ success: false, message: 'Admin authorization required' }); }
}

router.get('/vehicle-types', requireAdmin, async (_req, res) => {
  try {
    const rows = await Bodytypes.find().select('name').sort({ name: 1 }).lean().exec();
    return res.json({ success: true, vehicle_types: rows.map(row => row.name).filter(Boolean) });
  } catch (_) { return res.status(500).json({ success: false, message: 'Unable to load vehicle types' }); }
});

router.get('/search', requireAdmin, async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (query.length < 2 || query.length > 120) return res.status(400).json({ success: false, message: 'Enter a place name between 2 and 120 characters.' });
  const key = String(process.env.GEOAPIFY_API_KEY || '').trim();
  if (!key) return res.status(503).json({ success: false, message: 'Location search is not configured.' });
  request.get({ url: 'https://api.geoapify.com/v1/geocode/search', qs: { text: query, filter: 'countrycode:tz', format: 'json', limit: 5, apiKey: key }, json: true, timeout: 10000 }, (err, response, body) => {
    if (err || !response || response.statusCode !== 200 || !body || !Array.isArray(body.results)) return res.status(502).json({ success: false, message: 'Location search is temporarily unavailable.' });
    const places = body.results.filter(item => Number.isFinite(item.lat) && Number.isFinite(item.lon)).map(item => ({ label: String(item.formatted || item.name || ''), latitude: item.lat, longitude: item.lon }));
    return res.json({ success: true, places });
  });
});

router.get('/locations', requireAdmin, async (_req, res) => {
  try { return res.json({ success: true, locations: await TollLocation.find().sort({ name: 1 }).lean().exec() }); }
  catch (_) { return res.status(500).json({ success: false, message: 'Unable to load toll locations' }); }
});

router.post('/locations', requireAdmin, async (req, res) => {
  try {
    const input = req.body || {};
    const doc = new TollLocation({ name: input.name, latitude: input.latitude, longitude: input.longitude, radius_m: input.radius_m, status: input.status, location_source: input.location_source, verified_at: input.verified_at, rates: input.rates });
    if (doc.status === 'active' && (!doc.verified_at || !doc.location_source)) return res.status(400).json({ success: false, message: 'Active tolls need a verification date and location source' });
    await doc.save();
    return res.status(201).json({ success: true, location: doc });
  } catch (error) { const message = error && error.name === 'ValidationError' ? Object.values(error.errors || {}).map(item => item.message).join('; ') : ''; return res.status(400).json({ success: false, message: message || 'Invalid toll location or rates. Check the name, coordinates and vehicle rates.' }); }
});

function inputExplicitlyVerified(input) {
  return input && input.status === 'active' && typeof input.location_source === 'string' && !!input.location_source.trim() && !!input.verified_at && Number.isFinite(new Date(input.verified_at).getTime());
}

router.put('/locations/:id', requireAdmin, async (req, res) => {
  try {
    const doc = await TollLocation.findById(req.params.id).exec();
    if (!doc) return res.status(404).json({ success: false, message: 'Toll location not found' });
    const changedPosition = ['latitude', 'longitude'].some(field => Object.prototype.hasOwnProperty.call(req.body || {}, field) && Number(req.body[field]) !== Number(doc[field]));
    for (const field of ['name', 'latitude', 'longitude', 'radius_m', 'status', 'location_source', 'verified_at', 'rates']) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) doc[field] = req.body[field];
    }
    if (changedPosition && !inputExplicitlyVerified(req.body)) { doc.status = 'draft'; doc.verified_at = null; }
    if (doc.status === 'active' && (!doc.verified_at || !doc.location_source)) return res.status(400).json({ success: false, message: 'Active tolls need a verification date and location source' });
    await doc.save();
    return res.json({ success: true, location: doc });
  } catch (error) { const message = error && error.name === 'ValidationError' ? Object.values(error.errors || {}).map(item => item.message).join('; ') : ''; return res.status(400).json({ success: false, message: message || 'Invalid toll location or rates. Check the name, coordinates and vehicle rates.' }); }
});

router.post('/preview', requireAdmin, async (req, res) => {
  try {
    const matches = findTollsOnRoute(req.body.coordinates, await TollLocation.find({ status: 'active' }).lean().exec(), req.body.vehicle_type);
    return res.json({ success: true, matches, coverage_complete: false });
  } catch (_) { return res.status(400).json({ success: false, message: 'A valid route geometry is required' }); }
});

module.exports = router;
