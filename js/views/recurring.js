// Recurring: list of repeating expenses and paychecks. Pause, resume, or stop them.

import { state, getCategory, updateRecurring, deleteRecurring } from '../store.js';
import { describeRule, nextOccurrence, monthlyEquivalent } from '../logic/recurring.js';
import { toast } from '../components/toast.js';
import { escapeHtml as e, formatMoney, todayISO, formatDateShort } from '../utils.js';

export const live = true;

export function render(el) {
  const money = (n) => formatMoney(n, state.settings.currency);
  const today = todayISO();
  const active = state.recurring.filter((r) => r.active);
  const inMo = active.filter((r) => r.type === 'income').reduce((a, r) => a + monthlyEquivalent(r), 0);
  const outMo = active.filter((r) => r.type === 'expense').reduce((a, r) => a + monthlyEquivalent(r), 0);

  const group = (type, title) => {
    const rules = state.recurring.filter((r) => r.type === type).sort((a, b) => a.name.localeCompare(b.name));
    if (!rules.length) return '';
    return `<section class="card"><h2>${title}</h2><ul class="rule-list">
      ${rules.map((r) => {
        const cat = getCategory(r.categoryId);
        const next = r.active ? nextOccurrence(r, r.lastGenerated > today ? r.lastGenerated : today) : null;
        return `<li class="rule ${r.active ? '' : 'paused'}">
          <span class="tx-icon" style="--c:${type === 'income' ? 'var(--ok)' : cat?.color ?? 'var(--muted)'}">${type === 'income' ? '💵' : e(cat?.emoji ?? '📦')}</span>
          <span class="tx-main"><strong>${e(r.name)}</strong>
            <small>${e(describeRule(r))}${cat ? ` · ${e(cat.name)}` : ''}${r.active ? (next ? ` · next ${formatDateShort(next)}` : '') : ' · Paused'}</small></span>
          <span class="tx-amt ${type}">${money(r.amount)}</span>
          <span class="rule-actions">
            <button class="btn small ghost" data-toggle="${r.id}">${r.active ? 'Pause' : 'Resume'}</button>
            <button class="btn small ghost danger-text" data-del="${r.id}">Stop</button>
          </span>
        </li>`;
      }).join('')}
    </ul></section>`;
  };

  el.innerHTML = `
    <header class="topbar"><a class="link" href="#/settings">‹ Settings</a><h1>Recurring</h1><span></span></header>
    ${state.recurring.length ? `
      <section class="card stat-row">
        <div><small>Income / mo</small><strong class="ok">${money(inMo)}</strong></div>
        <div><small>Bills / mo</small><strong>${money(outMo)}</strong></div>
        <div><small>Free / mo</small><strong>${money(inMo - outMo)}</strong></div>
      </section>
      ${group('income', 'Income')}
      ${group('expense', 'Expenses')}`
    : `<section class="card"><p class="muted">Nothing repeats yet. When adding an expense or paycheck, turn on <strong>Repeats</strong> to log it automatically.</p>
       <a class="btn primary block" href="#/add">Add an entry</a></section>`}`;

  el.querySelectorAll('[data-toggle]').forEach((b) => {
    b.onclick = async () => {
      const r = state.recurring.find((x) => x.id === b.dataset.toggle);
      await updateRecurring(r.id, { active: !r.active });
      toast(r.active ? `Resumed ${r.name}` : `Paused ${r.name}`);
    };
  });
  el.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      const r = state.recurring.find((x) => x.id === b.dataset.del);
      if (!confirm(`Stop repeating “${r.name}”? Entries already logged stay in your history.`)) return;
      await deleteRecurring(r.id);
      toast(`${r.name} will no longer repeat`);
    };
  });
}
