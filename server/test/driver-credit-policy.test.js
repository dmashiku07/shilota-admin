const test = require('node:test');
const assert = require('node:assert/strict');
const { cashLevyForFare, evaluateCashRideCredit, evaluateRideCreditAtDispatch } = require('../services/driverCreditPolicy');

test('all ride requests require positive driver credit', () => {
  assert.equal(evaluateRideCreditAtDispatch('cash', 0).eligible, false);
  assert.equal(evaluateRideCreditAtDispatch('cash', 1).eligible, true);
  assert.equal(evaluateRideCreditAtDispatch('wallet', 0).eligible, false);
  assert.equal(evaluateRideCreditAtDispatch('online', 0).eligible, false);
  assert.equal(evaluateRideCreditAtDispatch('online', 1).eligible, true);
});

test('cash levy is 0.5 percent of the fare', () => {
  assert.equal(cashLevyForFare(10000), 50);
  assert.equal(cashLevyForFare(1234), 6.17);
  assert.equal(cashLevyForFare('not a fare'), null);
});

test('cash rides require enough positive driver credit', () => {
  assert.equal(evaluateCashRideCredit('cash', 10000, 50).eligible, true);
  assert.equal(evaluateCashRideCredit('cash', 10000, 49.99).eligible, false);
  assert.equal(evaluateCashRideCredit('cash', 10000, 0).eligible, false);
  assert.equal(evaluateCashRideCredit('cash', null, 50).eligible, false);
});

test('non-cash rides are not blocked by the cash credit condition', () => {
  assert.equal(evaluateCashRideCredit('online', 10000, 0).eligible, true);
  assert.equal(evaluateCashRideCredit('', 10000, 0).eligible, false);
});
