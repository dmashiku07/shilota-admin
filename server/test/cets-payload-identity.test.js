const test = require('node:test');
const assert = require('node:assert/strict');
const cets = require('../services/cetsService');

test('driver submission uses the recorded licence category', () => {
  const driver = { full_name: 'Test Driver', email: 'test@example.test', phone_number: '0712345678', driver_license_number: 'DL-TEST', licence_category: 'D' };
  assert.equal(cets.buildDriverPayload(driver, {}).licenceCategory, 'D');
  assert.throws(() => cets.buildDriverPayload({ ...driver, licence_category: '' }, {}), /licenceCategory is required/);
});

test('vehicle submission prefers the recorded registration plate over a vehicle identifier', () => {
  const vehicle = { registration_plate: 'T 123 ABC', vehicle_number: '12345', vehicle_name: 'Test vehicle', vehicle_chasis_number: 'CHASSIS-TEST', vehicle_registration_date: '2026-01-01', vehicle_type: 'CAR' };
  const payload = cets.buildVehiclePayload(vehicle, { vehicleTypeEnum: 'CAR' });
  assert.equal(payload.vehicleRegistrationNumber, 'T 123 ABC');
});

test('trip distance is converted from stored kilometres to CeTS metres', () => {
  const context = {
    ride: { _id: 'trip-test', pickup_lng: 39, pickup_lat: -6, drop_lng: 39.1, drop_lat: -6.1, ride_started_at: new Date('2026-12-01T10:00:00Z'), ride_completed_at: new Date('2026-12-01T10:30:00Z'), baseprice: 10000, total: 10000, ridedistance: 12.4, registration_plate: 'T 123 ABC', pickup_location: 'A', drop_location: 'B' },
    driver: { driver_license_number: 'DL-TEST' }, user: { full_name: 'Test Passenger', phone_number: '0712345678' }, vehicle: {}, review: null
  };
  assert.equal(cets.buildTripPayload(context, {}).tripDistance, 12400);
  assert.equal(cets.buildTripPayload(context, { tripDistance: 12345 }).tripDistance, 12345);
});
