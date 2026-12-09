// App state + all write operations. Views read `state` and call these functions.
// Every write goes to IndexedDB first-class (write-through), then listeners re-render.

import { db, STORES } from './db.js';
import { uid, todayISO, monthKey, monthLabel, round2, formatMoney } from './utils.js';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, FALLBACK_CATEGORY_ID } from './logic/defaults.js';
import { dueOccurrences } from './logic/recurring.js';
import { learn } from './logic/autocat.js';
import { categorySpent, thresholdCrossed } from './logic/budget.js';
import { notify } from './notifications.js';
import { toast } from './components/toast.js';

export const state = {
  ready: false,
  categories: [],
  transactions: [],
  recurring: [],
  merchants: {},
  settings: { ...DEFAULT_SETTINGS },
};

const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(state));

const sortCategories = () => state.categories.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
export const getCategory = (id) => state.categories.find((c) => c.id === id);
const money = (n) => formatMoney(n, state.settings.currency);

// ---------- startup ----------

export async function init() {
  const [cats, txs, rec, merch, settings] = await Promise.all(Object.keys(STORES).map((s) => db.getAll(s)));

  if (!cats.length) {
    state.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    await db.putMany('categories', state.categories);
  } else {
    state.categories = cats;
  }
  if (!getCategory(FALLBACK_CATEGORY_ID)) {
    const other = DEFAULT_CATEGORIES.find((c) => c.id === FALLBACK_CATEGORY_ID);
    state.categories.push({ ...other });
    await db.put('categories', other);
  }
  sortCategories();

  state.transactions = txs;
  state.recurring = rec;
  state.merchants = Object.fromEntries(merch.map((m) => [m.key, m]));
  for (const s of settings) state.settings[s.key] = s.value;

  // Ask the browser not to evict our data under storage pressure.
  navigator.storage?.persist?.().catch(() => {});

  state.ready = true;
  await runRecurring();
  emit();
}

// ---------- budget alerts ----------

async function checkBudget(categoryId, month, before) {
  if (month !== monthKey(todayISO())) return; // only alert for the current month
  const cat = getCategory(categoryId);
  if (!cat?.budget) return;
  const after = categorySpent(state.transactions, categoryId, month);
  const warnAt = state.settings.warnEnabled ? state.settings.warnAt : null;
  const crossed = thresholdCrossed(before, after, cat.budget, warnAt);
  const url = `./#/category/${cat.id}`;
  if (crossed === 'over') {
    await notify(`Over budget: ${cat.name}`, `${money(after)} spent of ${money(cat.budget)} (${money(after - cat.budget)} over)`, { url });
  } else if (crossed === 'warn') {
    await notify(`Heads up: ${cat.name}`, `${Math.round((after / cat.budget) * 100)}% of your ${money(cat.budget)} budget used`, { kind: 'info', url });
  }
}

// ---------- transactions ----------

function buildTransaction(input) {
  return {
    id: uid(),
    type: input.type === 'income' ? 'income' : 'expense',
    name: input.name.trim(),
    amount: round2(input.amount),
    categoryId: input.type === 'income' ? null : input.categoryId,
    date: input.date,
    note: (input.note || '').trim(),
    recurringId: input.recurringId || null,
    createdAt: Date.now(),
  };
}

async function rememberMerchant(t) {
  const entry = learn(state.merchants, t);
  if (entry) await db.put('merchants', entry);
}

export async function addTransaction(input, { silent = false } = {}) {
  const t = buildTransaction(input);
  const month = monthKey(t.date);
  const before = t.type === 'expense' ? categorySpent(state.transactions, t.categoryId, month) : 0;
  await db.put('transactions', t); // save first: if this fails, nothing changes on screen
  state.transactions.push(t);
  await rememberMerchant(t);
  if (!silent) {
    if (t.type === 'expense') await checkBudget(t.categoryId, month, before);
    emit();
  }
  return t;
}

export async function updateTransaction(id, patch) {
  const t = state.transactions.find((x) => x.id === id);
  if (!t) throw new Error('Entry not found');
  const nextType = patch.type ?? t.type;
  const nextCat = nextType === 'income' ? null : (patch.categoryId ?? t.categoryId);
  const nextMonth = monthKey(patch.date ?? t.date);
  const before = nextType === 'expense' ? categorySpent(state.transactions, nextCat, nextMonth) - (t.type === 'expense' && t.categoryId === nextCat && monthKey(t.date) === nextMonth ? t.amount : 0) : 0;

  const next = {
    ...t,
    type: nextType,
    name: (patch.name ?? t.name).trim(),
    amount: round2(patch.amount ?? t.amount),
    categoryId: nextCat,
    date: patch.date ?? t.date,
    note: (patch.note ?? t.note ?? '').trim(),
    updatedAt: Date.now(),
  };
  await db.put('transactions', next); // save first, then update what's on screen
  Object.assign(t, next);
  await rememberMerchant(t);
  if (t.type === 'expense') await checkBudget(t.categoryId, nextMonth, before);
  emit();
  return t;
}

export async function deleteTransaction(id) {
  await db.delete('transactions', id);
  state.transactions = state.transactions.filter((t) => t.id !== id);
  emit();
}

// ---------- recurring ----------

/** Save a recurring rule plus its first entry (on the chosen date), then catch up. */
export async function addRecurring(input, schedule) {
  const rule = {
    id: uid(),
    type: input.type,
    name: input.name.trim(),
    amount: round2(input.amount),
    categoryId: input.type === 'income' ? null : input.categoryId,
    note: (input.note || '').trim(),
    frequency: schedule.frequency,
    dayOfMonth: schedule.dayOfMonth ?? null,
    secondDay: schedule.secondDay ?? null,
    startDate: input.date,
    lastGenerated: input.date,
    active: true,
    createdAt: Date.now(),
  };
  await db.put('recurring', rule);
  state.recurring.push(rule);
  await addTransaction({ ...input, recurringId: rule.id });
  await runRecurring();
  return rule;
}

/** Log every recurring occurrence due between the last run and today. Runs on app open. */
export async function runRecurring() {
  const today = todayISO();
  const month = monthKey(today);
  const beforeByCat = new Map();
  let created = 0;

  for (const rule of state.recurring) {
    const dates = dueOccurrences(rule, today);
    if (!dates.length) continue;
    for (const date of dates) {
      if (rule.type === 'expense' && monthKey(date) === month && !beforeByCat.has(rule.categoryId)) {
        beforeByCat.set(rule.categoryId, categorySpent(state.transactions, rule.categoryId, month));
      }
      await addTransaction({ ...rule, date, recurringId: rule.id }, { silent: true });
      created += 1;
    }
    rule.lastGenerated = dates[dates.length - 1];
    await db.put('recurring', rule);
  }

  for (const [catId, before] of beforeByCat) await checkBudget(catId, month, before);
  if (created) {
    toast(`Logged ${created} recurring ${created === 1 ? 'entry' : 'entries'}`);
    emit();
  }
  return created;
}

export async function updateRecurring(id, patch) {
  const rule = state.recurring.find((r) => r.id === id);
  if (!rule) return;
  Object.assign(rule, patch);
  if (patch.active === true) {
    // Resuming should not backfill the paused period.
    rule.lastGenerated = todayISO() > (rule.lastGenerated || '') ? todayISO() : rule.lastGenerated;
  }
  await db.put('recurring', rule);
  emit();
}

/** Removes the rule only; already-logged entries stay in history. */
export async function deleteRecurring(id) {
  state.recurring = state.recurring.filter((r) => r.id !== id);
  await db.delete('recurring', id);
  emit();
}

// ---------- categories ----------

export async function addCategory({ name, emoji, color, budget }) {
  const c = {
    id: uid(),
    name: name.trim(),
    emoji: emoji || '🏷️',
    color,
    budget: budget || null,
    builtIn: false,
    order: Math.max(0, ...state.categories.map((x) => x.order ?? 0)) + 1,
  };
  state.categories.push(c);
  sortCategories();
  await db.put('categories', c);
  emit();
  return c;
}

export async function updateCategory(id, patch) {
  const c = getCategory(id);
  if (!c) return;
  const month = monthKey(todayISO());
  const before = c.budget;
  Object.assign(c, patch, { name: (patch.name ?? c.name).trim() });
  await db.put('categories', c);
  // Lowering a budget below current spending should alert right away.
  if (c.budget && c.budget !== before) {
    const spent = categorySpent(state.transactions, id, month);
    if (spent > c.budget) await notify(`Over budget: ${c.name}`, `${money(spent)} spent of ${money(c.budget)}`);
  }
  emit();
}

/** Deletes a category and moves its entries, rules and memory to "Other". */
export async function deleteCategory(id) {
  if (id === FALLBACK_CATEGORY_ID) throw new Error('The "Other" category cannot be deleted');
  const moved = [];
  for (const t of state.transactions) if (t.categoryId === id) { t.categoryId = FALLBACK_CATEGORY_ID; moved.push(t); }
  const rules = state.recurring.filter((r) => r.categoryId === id);
  rules.forEach((r) => { r.categoryId = FALLBACK_CATEGORY_ID; });
  const mems = Object.values(state.merchants).filter((m) => m.categoryId === id);
  mems.forEach((m) => { m.categoryId = FALLBACK_CATEGORY_ID; });

  state.categories = state.categories.filter((c) => c.id !== id);
  await Promise.all([
    db.delete('categories', id),
    moved.length && db.putMany('transactions', moved),
    rules.length && db.putMany('recurring', rules),
    mems.length && db.putMany('merchants', mems),
  ]);
  emit();
  return moved.length;
}

// ---------- settings ----------

export async function setSetting(key, value) {
  state.settings[key] = value;
  await db.put('settings', { key, value });
  emit();
}

// ---------- backup ----------

export function exportData() {
  return {
    app: 'expense-tracker',
    schema: 1,
    exportedAt: new Date().toISOString(),
    categories: state.categories,
    transactions: state.transactions,
    recurring: state.recurring,
    merchants: Object.values(state.merchants),
    settings: Object.entries(state.settings).map(([key, value]) => ({ key, value })),
  };
}

export async function importData(data) {
  if (data?.app !== 'expense-tracker' || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) {
    throw new Error('This file is not an Expense Tracker backup');
  }
  const rows = {};
  for (const [store, keyPath] of Object.entries(STORES)) {
    rows[store] = Array.isArray(data[store]) ? data[store] : [];
    if (rows[store].some((r) => !r || typeof r !== 'object' || r[keyPath] == null)) {
      throw new Error(`Backup file has an invalid ${store} entry. Nothing was changed.`);
    }
  }
  // One all-or-nothing transaction: a bad file can't leave you with half your data.
  await db.replaceAll(rows);
  state.settings = { ...DEFAULT_SETTINGS };
  await init();
}

export async function eraseAll() {
  await db.replaceAll({});
  state.settings = { ...DEFAULT_SETTINGS };
  await init();
}

export { monthLabel };
