const mongoose = require('mongoose');
const rateSchema = new mongoose.Schema({
  vehicle_type: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  effective_from: { type: Date },
  effective_until: { type: Date },
  source: { type: String, default: '' }
}, { _id: false });

const tollLocationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  radius_m: { type: Number, min: 10, max: 1000, default: 100 },
  status: { type: String, enum: ['draft', 'active', 'inactive'], default: 'draft' },
  location_source: { type: String, default: '' },
  verified_at: { type: Date },
  rates: { type: [rateSchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('TollLocation', tollLocationSchema);
