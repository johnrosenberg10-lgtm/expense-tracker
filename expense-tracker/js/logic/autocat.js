// Auto-categorization memory (pure functions).
// Every saved entry teaches the app: "Netflix" -> Entertainment, last amount 15.49.
// Next time the same name is typed, the category and amount are pre-filled.

import { normalizeName } from '../utils.js';

/** Mutates and returns the entry for this name. */
export function learn(map, { name, categoryId, amount, type }) {
  const key = normalizeName(name);
  if (!key) return null;
  const prev = map[key];
  const entry = {
    key,
    name: String(name).trim(),
    type,
    categoryId: categoryId ?? null,
    lastAmount: amount,
    count: (prev?.count || 0) + 1,
    lastUsed: Date.now(),
  };
  map[key] = entry;
  return entry;
}

/**
 * Exact (case/space-insensitive) match wins. Otherwise, after 3+ characters,
 * the most-used name that starts with the input is offered as a suggestion.
 */
export function suggest(map, name, type) {
  const key = normalizeName(name);
  if (!key) return null;
  const exact = map[key];
  if (exact && (!type || exact.type === type)) return { ...exact, match: 'exact' };
  if (key.length < 3) return null;
  let best = null;
  for (const e of Object.values(map)) {
    if (type && e.type !== type) continue;
    if (e.key.startsWith(key) && (!best || e.count > best.count)) best = e;
  }
  return best ? { ...best, match: 'prefix' } : null;
}
