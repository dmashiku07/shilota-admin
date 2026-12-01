const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('starting a ride does not cancel unrelated rides before PIN validation', () => {
  const source = fs.readFileSync(path.join(__dirname, '../apiroutes/driverapi.js'), 'utf8');
  const start = source.indexOf("router.post('/whereiam'");
  const end = source.indexOf("router.post('/goride'", start);
  assert.ok(start >= 0 && end > start, 'ride status handler must exist');
  const handler = source.slice(start, end);
  assert.match(handler, /driver_id:\s*driver\._id/);
  assert.match(handler, /onride_otp:\s*req\.body\.onride_otp/);
  assert.doesNotMatch(handler, /ridequery|rec\.ridestatus\s*=\s*['"]cancelled['"]/);
});
