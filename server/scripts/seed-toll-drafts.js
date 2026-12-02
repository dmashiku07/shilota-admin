// Explicitly invoked by an administrator; does not run on application startup.
// The marker is an approximate bridge location, not a verified plaza coordinate.
const mongoose = require('mongoose');
const config = require('../config');
const TollLocation = require('../schema/tolllocation');

async function main() {
  await mongoose.connect(config.database, { useNewUrlParser: true, useUnifiedTopology: true });
  try {
    const name = 'Nyerere Bridge (Kigamboni)';
    const existing = await TollLocation.findOne({ name }).lean().exec();
    if (!existing) {
      await TollLocation.create({ name, latitude: -6.859167, longitude: 39.299761, radius_m: 100, status: 'draft', rates: [], location_source: 'https://www.nssf.go.tz/pages/daraja-la-nyerere; approximate bridge coordinates: https://en.wikipedia.org/wiki/Nyerere_Bridge' });
      console.log('Created one draft location; plaza position and rates require verification.');
    } else console.log('Existing toll location retained without changes.');
  } finally { await mongoose.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
