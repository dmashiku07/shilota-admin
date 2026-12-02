// Atomic within one driver document; callers must reconcile the associated
// payment and receipt separately because production MongoDB is standalone.
const { cashLevyForFare } = require('./driverCreditPolicy');

async function debitCashRide({ Driver, driverId, rideId, fare, now = new Date() }) {
  const amount = cashLevyForFare(fare);
  if (!driverId || !rideId || amount === null || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('A driver, ride and positive fare with a nonzero levy are required');
  }
  const entry = { ride_id: String(rideId), fare: Number(fare), amount, recorded_at: now };
  const updated = await Driver.findOneAndUpdate(
    { _id: driverId, 'latra_credit_entries.ride_id': { $ne: String(rideId) }, walletmoney: { $gte: amount, $gt: 0 } },
    { $inc: { walletmoney: -amount }, $push: { latra_credit_entries: entry } },
    { new: true }
  ).lean().exec();
  if (updated) return { status: 'debited', entry, balance: updated.walletmoney };
  const existing = await Driver.findById(driverId).select('walletmoney latra_credit_entries').lean().exec();
  if (!existing) return { status: 'driver_not_found' };
  const prior = (existing.latra_credit_entries || []).find(item => String(item.ride_id) === String(rideId));
  if (prior) {
    if (Number(prior.fare) !== Number(fare) || Number(prior.amount) !== amount) {
      return { status: 'fare_conflict', entry: prior, balance: existing.walletmoney };
    }
    return { status: 'already_debited', entry: prior, balance: existing.walletmoney };
  }
  return { status: 'insufficient_credit', balance: existing.walletmoney };
}

module.exports = { debitCashRide };
