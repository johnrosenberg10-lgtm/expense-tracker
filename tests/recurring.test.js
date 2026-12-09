import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occurrencesBetween, dueOccurrences, nextOccurrence, describeRule } from '../js/logic/recurring.js';

const base = { active: true, lastGenerated: null };

test('monthly rule fires on the chosen day each month', () => {
  const rule = { ...base, frequency: 'monthly', dayOfMonth: 1, startDate: '2026-01-01' };
  assert.deepEqual(occurrencesBetween(rule, '2026-01-01', '2026-03-15'), ['2026-01-01', '2026-02-01', '2026-03-01']);
});

test('day 31 clamps to the last day of short months', () => {
  const rule = { ...base, frequency: 'monthly', dayOfMonth: 31, startDate: '2026-01-31' };
  assert.deepEqual(occurrencesBetween(rule, '2026-01-01', '2026-04-30'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});

test('leap year February', () => {
  const rule = { ...base, frequency: 'monthly', dayOfMonth: 30, startDate: '2028-01-30' };
  assert.deepEqual(occurrencesBetween(rule, '2028-02-01', '2028-02-29'), ['2028-02-29']);
});

test('semimonthly paychecks on the 1st and 15th', () => {
  const rule = { ...base, frequency: 'semimonthly', dayOfMonth: 1, secondDay: 15, startDate: '2026-01-01' };
  assert.deepEqual(occurrencesBetween(rule, '2026-01-01', '2026-02-10'), ['2026-01-01', '2026-01-15', '2026-02-01']);
});

test('biweekly and weekly step from the start date', () => {
  const bi = { ...base, frequency: 'biweekly', startDate: '2026-01-02' };
  assert.deepEqual(occurrencesBetween(bi, '2026-01-10', '2026-02-15'), ['2026-01-16', '2026-01-30', '2026-02-13']);
  const wk = { ...base, frequency: 'weekly', startDate: '2026-03-02' };
  assert.deepEqual(occurrencesBetween(wk, '2026-03-01', '2026-03-20'), ['2026-03-02', '2026-03-09', '2026-03-16']);
});

test('weekly steps survive the DST change (US, March 8 2026)', () => {
  const wk = { ...base, frequency: 'weekly', startDate: '2026-03-01' };
  assert.deepEqual(occurrencesBetween(wk, '2026-03-01', '2026-03-22'), ['2026-03-01', '2026-03-08', '2026-03-15', '2026-03-22']);
});

test('dueOccurrences only returns what has not been logged yet', () => {
  const rule = { ...base, frequency: 'monthly', dayOfMonth: 1, startDate: '2026-09-01', lastGenerated: '2026-10-01' };
  assert.deepEqual(dueOccurrences(rule, '2026-12-07'), ['2026-11-01', '2026-12-01']);
  assert.deepEqual(dueOccurrences({ ...rule, active: false }, '2026-12-07'), []);
  assert.deepEqual(dueOccurrences({ ...rule, lastGenerated: '2026-12-01' }, '2026-12-07'), []);
});

test('nextOccurrence and describeRule', () => {
  const rule = { ...base, frequency: 'monthly', dayOfMonth: 15, startDate: '2026-01-15' };
  assert.equal(nextOccurrence(rule, '2026-12-07'), '2026-12-15');
  assert.equal(nextOccurrence(rule, '2026-12-15'), '2027-01-15');
  assert.equal(describeRule(rule), 'Monthly on the 15th');
});
