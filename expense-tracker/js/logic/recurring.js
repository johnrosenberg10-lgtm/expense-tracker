// Recurring rule engine (pure functions).
//
// A rule looks like:
// {
//   id, type: 'expense' | 'income', name, amount, categoryId, note,
//   frequency: 'monthly' | 'semimonthly' | 'biweekly' | 'weekly',
//   dayOfMonth,      // monthly + semimonthly (1-31, clamped to month length)
//   secondDay,       // semimonthly only, e.g. 1st and 15th paychecks
//   startDate,       // 'YYYY-MM-DD', first possible occurrence (anchor for weekly/biweekly)
//   lastGenerated,   // 'YYYY-MM-DD' of the newest occurrence already logged
//   active: true
// }

import { parseISO, toISO, ordinal } from '../utils.js';

export const FREQUENCIES = {
  monthly: 'Monthly',
  semimonthly: 'Twice a month',
  biweekly: 'Every 2 weeks',
  weekly: 'Weekly',
};

export const daysInMonth = (y, m0) => new Date(y, m0 + 1, 0).getDate();

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

const dayDiff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

/** All dates (inclusive) between from and to on which the rule fires. */
export function occurrencesBetween(rule, from, to) {
  if (from < rule.startDate) from = rule.startDate;
  if (from > to) return [];
  const out = [];

  if (rule.frequency === 'weekly' || rule.frequency === 'biweekly') {
    const step = rule.frequency === 'weekly' ? 7 : 14;
    const k = Math.max(0, Math.ceil(dayDiff(rule.startDate, from) / step));
    for (let d = addDays(rule.startDate, k * step); d <= to; d = addDays(d, step)) {
      if (d >= from) out.push(d);
    }
    return out;
  }

  const days = rule.frequency === 'semimonthly'
    ? [rule.dayOfMonth, rule.secondDay]
    : [rule.dayOfMonth];

  const start = parseISO(from);
  const end = parseISO(to);
  let y = start.getFullYear();
  let m = start.getMonth();
  const seen = new Set();
  while (y < end.getFullYear() || (y === end.getFullYear() && m <= end.getMonth())) {
    for (const day of days) {
      const clamped = Math.min(Number(day), daysInMonth(y, m)); // 31st -> 28/29/30 in short months
      const iso = toISO(new Date(y, m, clamped));
      if (iso >= from && iso <= to && !seen.has(iso)) {
        seen.add(iso);
        out.push(iso);
      }
    }
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  return out.sort();
}

/** Occurrences not yet logged, up to and including today. */
export function dueOccurrences(rule, today) {
  if (!rule.active) return [];
  const from = rule.lastGenerated ? addDays(rule.lastGenerated, 1) : rule.startDate;
  return occurrencesBetween(rule, from, today);
}

/** Next date after `afterISO` on which the rule fires (or null). */
export function nextOccurrence(rule, afterISO) {
  return occurrencesBetween(rule, addDays(afterISO, 1), addDays(afterISO, 70))[0] ?? null;
}

export function describeRule(rule) {
  switch (rule.frequency) {
    case 'monthly': return `Monthly on the ${ordinal(Number(rule.dayOfMonth))}`;
    case 'semimonthly': return `On the ${ordinal(Number(rule.dayOfMonth))} and ${ordinal(Number(rule.secondDay))}`;
    case 'biweekly': return `Every 2 weeks on ${weekday(rule.startDate)}`;
    case 'weekly': return `Every ${weekday(rule.startDate)}`;
    default: return 'Repeats';
  }
}

const weekday = (iso) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'long' });

/** Rough monthly equivalent, for "committed per month" totals. */
export function monthlyEquivalent(rule) {
  const f = { monthly: 1, semimonthly: 2, biweekly: 26 / 12, weekly: 52 / 12 }[rule.frequency] ?? 1;
  return rule.amount * f;
}
