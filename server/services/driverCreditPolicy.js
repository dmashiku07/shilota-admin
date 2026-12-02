// Pure policy only: this does not debit a wallet or record a completed ride.
function cashLevyForFare(fare) {
  const amount = Number(fare);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round((amount * 0.005 + Number.EPSILON) * 100) / 100;
}

function evaluateCashRideCredit(paymentType, fare, credit) {
  const method = String(paymentType || '').trim().toLowerCase();
  if (['online', 'mobile money', 'mobile_money', 'payment', 'wallet'].includes(method)) {
    return { eligible: true, reason: '', requiredCredit: 0 };
  }
  if (method !== 'cash') {
    return { eligible: false, reason: 'PAYMENT_METHOD_UNAVAILABLE', requiredCredit: null };
  }
  const requiredCredit = cashLevyForFare(fare);
  const availableCredit = Number(credit);
  if (requiredCredit === null || !Number.isFinite(availableCredit)) {
    return { eligible: false, reason: 'CASH_CREDIT_INFORMATION_UNAVAILABLE', requiredCredit };
  }
  if (availableCredit <= 0 || availableCredit < requiredCredit) {
    return { eligible: false, reason: 'INSUFFICIENT_DRIVER_CREDIT', requiredCredit };
  }
  return { eligible: true, reason: '', requiredCredit };
}

// At dispatch the final fare may not yet be known. Enforce the agreed
// positive-credit requirement without treating an estimated total as a fare.
function evaluateRideCreditAtDispatch(paymentType, credit) {
  if (String(paymentType || '').trim().toLowerCase() !== 'cash') {
    return { eligible: true };
  }
  const balance = Number(credit);
  if (!Number.isFinite(balance) || balance <= 0) {
    return { eligible: false, code: 'INSUFFICIENT_DRIVER_CREDIT', message: 'Add driver credit before accepting a cash ride.' };
  }
  return { eligible: true };
}

module.exports = { cashLevyForFare, evaluateCashRideCredit, evaluateRideCreditAtDispatch };
