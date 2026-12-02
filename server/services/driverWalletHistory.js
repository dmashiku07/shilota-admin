function combineDriverHistory(wallets, entries) {
  const levyEntries = (entries || []).map(entry => ({
    _id: 'latra-' + String(entry.ride_id),
    onride_id: String(entry.ride_id),
    transaction: 'LATRA levy (0.5%)',
    type: 'debit',
    amount: entry.amount,
    updated_at: String(Math.floor(new Date(entry.recorded_at).getTime() / 1000))
  }));
  return (wallets || []).map(item => typeof item.toObject === 'function' ? item.toObject() : item)
    .concat(levyEntries)
    .sort((a, b) => Number(b.updated_at || 0) - Number(a.updated_at || 0));
}

module.exports = { combineDriverHistory };
