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
