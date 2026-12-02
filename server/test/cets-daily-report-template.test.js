const test = require('node:test');
const assert = require('node:assert/strict');
const cets = require('../services/cetsService');
const config = require('../config');

test('daily report matches the fields of previously accepted reports without an operator', () => {
  const previous = config.cets.operator;
  config.cets.operator = '';
  try {
    const result = cets.buildDailyReportPayload('2026-12-01', { totalTrip: 0, totalPaidAmount: 0 }, {});
    assert.deepEqual(result, { totalTrip: 0, totalPaidAmount: 0, reportDate: '2026-12-01' });
  } finally { config.cets.operator = previous; }
});

test('daily report retains an explicitly supplied operator without requiring one', () => {
  const result = cets.buildDailyReportPayload('2026-12-01', { totalTrip: 2, totalPaidAmount: 3000 }, { operator: 'test' });
  assert.equal(result.operator, 'test');
});
