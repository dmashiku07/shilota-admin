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

function receiptCharges(ride, total) {
  const breakdown = rideChargeBreakdown(ride);
  return {
    basefare: breakdown.fare,
    booking_fee: breakdown.bookingFee,
    toll_fee: breakdown.tollFee,
    latra_levy: breakdown.latraLevy,
    ride_total: recordedAmount(total),
    toll_status: ride && ride.toll_assessment && ride.toll_assessment.status || 'unknown'
  };
}

module.exports = { recordedAmount, rideChargeBreakdown, snapshotRecordedCharges, receiptCharges };
