const { reconcileCashRideLevy } = require('./reconcileCashRideLevy');

function markNewCashPayment(payment) {
  if (String(payment.payment_type || '').toLowerCase() === 'cash') {
    payment.latra_credit_state = 'pending';
    payment.latra_credit_next_attempt_at = new Date();
  }
  return payment;
}

async function processCashLevyPayment({ Payments, Driver, Rides, payment, now = new Date() }) {
  const ride = await Rides.findById(payment.onride_id).lean().exec();
  let result;
  try {
    result = await reconcileCashRideLevy({ Driver, Rides, payment, ride, now });
  } catch (error) {
    result = { status: 'temporary_error' };
  }
  const state = result.status === 'recorded' ? 'recorded' :
    ['insufficient_credit', 'temporary_error'].includes(result.status) ? 'pending' : 'held';
  await Payments.updateOne({ _id: payment._id, latra_credit_state: 'pending' }, { $set: {
    latra_credit_state: state,
    latra_credit_error: state === 'recorded' ? '' : result.status,
    latra_credit_next_attempt_at: new Date(now.getTime() + 60000)
  } }).exec();
  return { state, reason: result.status };
}

async function runCashLevyBatch({ Payments, Driver, Rides, now = new Date(), limit = 50 }) {
  const payments = await Payments.find({ latra_credit_state: 'pending', latra_credit_next_attempt_at: { $lte: now } })
    .sort({ latra_credit_next_attempt_at: 1 }).limit(limit).lean().exec();
  for (const payment of payments) {
    await processCashLevyPayment({ Payments, Driver, Rides, payment, now });
  }
  return payments.length;
}

function startCashLevyWorker(models, intervalMs = 30000) {
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      await runCashLevyBatch(models);
    } catch (_) {
      // Do not log payment or customer information. Pending work is retried.
      console.error('Cash levy reconciliation failed; pending records will be retried.');
    } finally {
      running = false;
    }
  }
  const timer = setInterval(tick, intervalMs);
  if (timer.unref) timer.unref();
  tick();
  return () => clearInterval(timer);
}

module.exports = { markNewCashPayment, processCashLevyPayment, runCashLevyBatch, startCashLevyWorker };
