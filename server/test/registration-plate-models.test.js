const test = require('node:test');
const assert = require('node:assert/strict');
const Vehicle = require('../schema/vehicles');
const Ride = require('../schema/rides');

test('vehicle registration plate is distinct from the legacy vehicle number', () => {
  const vehicle = new Vehicle({ user_id: 'driver', vehicle_number: '12345', registration_plate: 'T 123 ABC' });
  const data = vehicle.toObject();
  assert.equal(data.vehicle_number, '12345');
  assert.equal(data.registration_plate, 'T 123 ABC');
});

test('a ride can retain the plate and recorded charge values independently', () => {
  const ride = new Ride({ registration_plate: 'T 123 ABC', vehicle_no: '12345', booking_fee: 500, toll_fee: 100, latra_levy: 50 });
  const data = ride.toObject();
  assert.equal(data.registration_plate, 'T 123 ABC');
  assert.equal(data.vehicle_no, '12345');
  assert.equal(data.booking_fee, 500);
  assert.equal(data.toll_fee, 100);
  assert.equal(data.latra_levy, 50);
});
