// Month summaries and budget threshold checks (pure functions).

import { round2 } from '../utils.js';

export const inMonth = (t, month) => t.date.slice(0, 7) === month;

export function summarizeMonth(transactions, categories, month) {
  let income = 0;
  let expenses = 0;
  const spent = new Map();

  for (const t of transactions) {
    if (!inMonth(t, month)) continue;
    if (t.type === 'income') {
      income += t.amount;
    } else {
      expenses += t.amount;
      spent.set(t.categoryId, (spent.get(t.categoryId) || 0) + t.amount);
    }
  }

  const byCategory = categories
    .map((c) => {
      const s = round2(spent.get(c.id) || 0);
      return {
        category: c,
        spent: s,
        budget: c.budget ?? null,
        pctOfBudget: c.budget ? s / c.budget : null,
        over: !!c.budget && s > c.budget,
      };
    })
    .sort((a, b) => b.spent - a.spent || (a.category.order ?? 99) - (b.category.order ?? 99));

  return {
    month,
    income: round2(income),
    expenses: round2(expenses),
    leftover: round2(income - expenses),
    byCategory,
  };
}

export function categorySpent(transactions, categoryId, month) {
  let total = 0;
  for (const t of transactions) {
    if (t.type === 'expense' && t.categoryId === categoryId && inMonth(t, month)) total += t.amount;
  }
  return round2(total);
}

/**
 * Did a change move spending across a threshold?
 * Returns 'over' (crossed 100%), 'warn' (crossed warnAt but still within budget), or null.
 */
export function thresholdCrossed(before, after, budget, warnAt = null) {
  if (!budget || budget <= 0) return null;
  if (before <= budget && after > budget) return 'over';
  if (warnAt && before < budget * warnAt && after >= budget * warnAt && after <= budget) return 'warn';
  return null;
}

/** Months (YYYY-MM) that have any entries, newest first, always including `current`. */
export function monthsWithData(transactions, current) {
  const set = new Set(transactions.map((t) => t.date.slice(0, 7)));
  set.add(current);
  return [...set].filter((m) => m <= current).sort().reverse();
}
