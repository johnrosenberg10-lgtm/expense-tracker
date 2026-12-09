import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeMonth, thresholdCrossed, categorySpent, monthsWithData } from '../js/logic/budget.js';
import { learn, suggest } from '../js/logic/autocat.js';
import { parseAmount } from '../js/utils.js';

const cats = [
  { id: 'housing', name: 'Rent', budget: null, order: 0 },
  { id: 'entertainment', name: 'Entertainment', budget: 500, order: 1 },
];
const tx = [
  { type: 'income', amount: 2000, date: '2026-12-01' },
  { type: 'expense', amount: 500, categoryId: 'housing', date: '2026-12-01' },
  { type: 'expense', amount: 15.49, categoryId: 'entertainment', date: '2026-12-02' },
  { type: 'expense', amount: 99, categoryId: 'entertainment', date: '2026-11-20' },
];

test('summarizeMonth totals income, expenses and leftover for one month only', () => {
  const s = summarizeMonth(tx, cats, '2026-12');
  assert.equal(s.income, 2000);
  assert.equal(s.expenses, 515.49);
  assert.equal(s.leftover, 1484.51);
  assert.equal(s.byCategory[0].category.id, 'housing'); // sorted by spend
  assert.equal(categorySpent(tx, 'entertainment', '2026-11'), 99);
});

test('thresholdCrossed fires once when crossing, not when already over', () => {
  assert.equal(thresholdCrossed(450, 520, 500), 'over');
  assert.equal(thresholdCrossed(520, 540, 500), null);
  assert.equal(thresholdCrossed(300, 410, 500, 0.8), 'warn');
  assert.equal(thresholdCrossed(300, 410, 500, null), null);
  assert.equal(thresholdCrossed(100, 200, null), null);
});

test('monthsWithData lists months newest first and includes the current month', () => {
  assert.deepEqual(monthsWithData(tx, '2027-01'), ['2027-01', '2026-12', '2026-11']);
});

test('auto-categorize: exact match ignores case and spacing; prefix suggests', () => {
  const map = {};
  learn(map, { name: 'Netflix', categoryId: 'entertainment', amount: 15.49, type: 'expense' });
  learn(map, { name: 'Paycheck', categoryId: null, amount: 2000, type: 'income' });
  assert.equal(suggest(map, '  netflix ', 'expense').categoryId, 'entertainment');
  assert.equal(suggest(map, 'netflix', 'expense').match, 'exact');
  assert.equal(suggest(map, 'Netf', 'expense').match, 'prefix');
  assert.equal(suggest(map, 'Ne', 'expense'), null);
  assert.equal(suggest(map, 'netflix', 'income'), null); // type must match
  learn(map, { name: 'NETFLIX', categoryId: 'other', amount: 17.99, type: 'expense' });
  assert.equal(suggest(map, 'netflix').categoryId, 'other'); // latest choice wins
  assert.equal(map.netflix.count, 2);
});

test('parseAmount handles symbols and commas', () => {
  assert.equal(parseAmount('$1,200.50'), 1200.5);
  assert.equal(parseAmount('15.499'), 15.5);
  assert.ok(Number.isNaN(parseAmount('')));
  assert.ok(Number.isNaN(parseAmount('abc')));
});
