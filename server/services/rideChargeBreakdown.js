function recordedAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : null;
}

function rideChargeBreakdown(ride) {
  return {
    fare: recordedAmount(ride && ride.total),
    bookingFee: recordedAmount(ride && ride.booking_fee),
    tollFee: recordedAmount(ride && ride.toll_fee),
    latraLevy: recordedAmount(ride && ride.latra_levy)
  };
}

// Preserve the ride's amount first; only snapshot an actual configured amount.
function snapshotRecordedCharges(ride, admin) {
  for (const field of ['booking_fee', 'toll_fee']) {
    const onRide = recordedAmount(ride[field]);
    // A toll applies only when recorded for this trip; a global value does not
    // establish that the selected route crossed a toll point.
    const configured = field === 'booking_fee' ? recordedAmount(admin && admin[field]) : null;
    if (onRide !== null) ride[field] = onRide;
    else if (configured !== null) ride[field] = configured;
  }
  return ride;
}

module.exports = { recordedAmount, rideChargeBreakdown, snapshotRecordedCharges };
