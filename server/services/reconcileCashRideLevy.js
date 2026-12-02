const { debitCashRide } = require('./latraCreditDebit');

// Safe to repeat after an interrupted payment: the driver's debit is atomic,
// and the receipt update is retried until it succeeds.
async function reconcileCashRideLevy({ Driver, Rides, payment, ride, now }) {
  if (!payment || !ride || String(payment.onride_id) !== String(ride._id) ||
      String(payment.driver_id) !== String(ride.driver_id)) {
    return { status: 'payment_ride_mismatch' };
  }
  if (String(payment.payment_type || '').toLowerCase() !== 'cash' ||
      String(payment.payment_status || '').toLowerCase() !== 'paid') {
    return { status: 'not_paid_cash' };
  }
  const fare = Number(payment.baseprice);
  if (!Number.isFinite(fare) || fare <= 0 || Number(ride.total) !== fare) {
    return { status: 'fare_unavailable_or_mismatch' };
  }
  const debit = await debitCashRide({ Driver, driverId: ride.driver_id, rideId: ride._id, fare, now });
  if (!['debited', 'already_debited'].includes(debit.status)) return debit;
  const updated = await Rides.updateOne(
    { _id: ride._id, driver_id: String(ride.driver_id), $or: [{ latra_levy: null }, { latra_levy: debit.entry.amount }] },
    { $set: { latra_levy: debit.entry.amount } }
  ).exec();
  if (!(updated.matchedCount || updated.n)) return { status: 'receipt_conflict', debit };
  return { status: 'recorded', debit };
}

module.exports = { reconcileCashRideLevy };
