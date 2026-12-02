const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const config = require("../config");
const {
  applyRideCompletionFinancials,
  buildPaymentDocument,
  getRideFinalAmount,
  isLegacyCommissionRide,
  markRidePaymentComplete
} = require("../services/rideRevenuePolicy");

const driverApiRouteSource = fs.readFileSync(
  path.join(__dirname, "..", "apiroutes", "driverapi.js"),
  "utf8"
);
const paymentRoutesSource = fs.readFileSync(
  path.join(__dirname, "..", "routes", "paymentRoutes.js"),
  "utf8"
);
const settlementRoutesSource = fs.readFileSync(
  path.join(__dirname, "..", "routes", "settlementRoutes.js"),
  "utf8"
);

function withCommissionFlag(value, callback) {
  const previous = config.featureFlags.commission_enabled;
  config.featureFlags.commission_enabled = value;
  try {
    callback();
  } finally {
    config.featureFlags.commission_enabled = previous;
  }
}

test("completed paid ride does not add or record tax", function () {
  withCommissionFlag(false, function () {
    const ride = {};
    applyRideCompletionFinancials({
      ride,
      baseFare: 10000,
      taxRate: 10,
      commissionBands: [{ price_from: 0, price_to: 50000, percentage: 20 }],
      commissionEnabled: false,
      roundCustomerPayableAmount: function (value) {
        return value;
      }
    });

    markRidePaymentComplete(ride, "cash", new Date("2026-07-22T09:00:00Z"));

    const payment = buildPaymentDocument({
      ride: { ...ride, _id: "ride-1", driver_id: "driver-1" },
      userId: "user-1",
      driverId: "driver-1",
      paymentType: "cash",
      paidAt: new Date("2026-07-22T09:00:00Z"),
      roundCustomerPayableAmount: function (value) {
        return value;
      }
    });

    assert.equal(ride.commissionamount, 0);
    assert.equal(ride.baseprice, 10000);
    assert.equal(ride.tax, 0);
    assert.equal(ride.final_ride_amount, 10000);
    assert.equal(ride.payment_status, "paid");
    assert.equal(ride.payment_direct_to_driver, 1);
    assert.equal(payment.ride_fare, 10000);
    assert.equal(payment.baseprice, 10000);
    assert.equal(payment.commissionamount, 0);
    assert.equal(payment.direct_to_driver, 1);
    assert.equal(payment.paid, 1);
  });
});

test('customer total adds recorded booking fee and actual trip toll once', function () {
  const ride = { booking_fee: 500, toll_fee: 300 };
  const options = { ride, baseFare: 10000, commissionEnabled: false, commissionBands: [], roundCustomerPayableAmount: value => Math.ceil(value / 500) * 500 };
  applyRideCompletionFinancials(options);
  assert.equal(ride.final_ride_amount, 10800);
  assert.equal(ride.total, 10000);
  applyRideCompletionFinancials(options);
  assert.equal(ride.final_ride_amount, 10800);
  const payment = buildPaymentDocument({ ride: { ...ride, _id: 'ride', driver_id: 'driver' }, userId: 'passenger', paymentType: 'cash' });
  assert.equal(payment.ride_fare, 10800);
  assert.equal(payment.baseprice, 10000);
});

test("completed unpaid ride remains unpaid until a payment record is created", function () {
  const ride = {};
  applyRideCompletionFinancials({
    ride,
    baseFare: 12000,
    taxRate: 5,
    commissionBands: [],
    commissionEnabled: false,
    roundCustomerPayableAmount: function (value) {
      return value;
    }
  });

  assert.equal(ride.payment_status, "unpaid");
  assert.equal(ride.payment_direct_to_driver, 1);
  assert.equal(getRideFinalAmount(ride), 12000);
});

test("accepted offer ride displays its agreed price before completion", function () {
  const ride = {
    ridestatus: "accepted",
    baseprice: 0,
    tax: 0,
    final_agreed_price: 5000
  };

  assert.equal(getRideFinalAmount(ride), 5000);
});

test('active trip total includes its recorded charges and not its levy', function () {
  assert.equal(getRideFinalAmount({ final_agreed_price: 10000, booking_fee: 500, toll_fee: 300, latra_levy: 50 }), 10800);
});

test("completed amount takes precedence over the earlier agreed offer", function () {
  const ride = {
    ridestatus: "completed",
    baseprice: 5000,
    tax: 0,
    final_agreed_price: 5000,
    final_ride_amount: 5500
  };

  assert.equal(getRideFinalAmount(ride), 5500);
});

test("tax configuration does not affect a new ride fare", function () {
  const ride = {};
  const result = applyRideCompletionFinancials({
    ride,
    baseFare: 30000,
    taxRate: 10,
    commissionBands: [],
    commissionEnabled: false,
    roundCustomerPayableAmount: function (value) {
      return value;
    }
  });

  assert.equal(result.quotedFare, 30000);
  assert.equal(result.taxAmount, 0);
  assert.equal(result.finalRideAmount, 30000);
  assert.equal(ride.baseprice, 30000);
  assert.equal(ride.tax, 0);
  assert.equal(getRideFinalAmount(ride), 30000);
});

test("cancelled ride branch remains protected from completion recalculation", function () {
  assert.match(driverApiRouteSource, /if \(rides\.ridestatus !== "cancelled"\)/);
});

test("historical commission ride remains recognizable and readable", function () {
  const legacyRide = {
    baseprice: 12000,
    tax: 1000,
    commissionamount: 2000
  };

  assert.equal(isLegacyCommissionRide(legacyRide), true);
  assert.equal(getRideFinalAmount(legacyRide), 13000);
});

test("duplicate ride-completion request stays idempotent", function () {
  assert.match(driverApiRouteSource, /if \(rides\.ridestatus === "completed"\)/);
  assert.match(driverApiRouteSource, /message: 'Your Ride has been marked as completed'/);
});

test("legacy settlement flows are blocked for new direct-to-driver rides", function () {
  assert.match(paymentRoutesSource, /direct_to_driver:\s*\{\s*\$ne: 1\s*\}/);
  assert.match(settlementRoutesSource, /Legacy settlement approvals are disabled while commission is turned off/);
});
