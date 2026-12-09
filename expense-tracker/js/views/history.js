// History: every month with data, newest first. Tap a month to open its full summary.

import { state } from '../store.js';
import { summarizeMonth, monthsWithData } from '../logic/budget.js';
import { escapeHtml as e, formatMoney, monthKey, todayISO, monthLabel } from '../utils.js';

export const live = true;

export function render(el) {
  const current = monthKey(todayISO());
  const money = (n) => formatMoney(n, state.settings.currency);
  const months = monthsWithData(state.transactions, current).map((m) => summarizeMonth(state.transactions, state.categories, m));
  const withData = months.filter((s) => s.income || s.expenses);
  const avgSpent = withData.length ? withData.reduce((a, s) => a + s.expenses, 0) / withData.length : 0;

  el.innerHTML = `
    <header class="topbar"><span></span><h1>History</h1><span></span></header>
    ${withData.length > 1 ? `<section class="card stat-row">
      <div><small>Months</small><strong>${withData.length}</strong></div>
      <div><small>Avg spent</small><strong>${money(avgSpent)}</strong></div>
      <div><small>Avg left</small><strong>${money(withData.reduce((a, s) => a + s.leftover, 0) / withData.length)}</strong></div>
    </section>` : ''}
    <ul class="month-list">
      ${months.map((s) => {
        const top = s.byCategory.filter((r) => r.spent > 0);
        const base = Math.max(s.income, s.expenses) || 1;
        const overs = top.filter((r) => r.over).length;
        return `<li><a class="card month-card" href="#/?m=${s.month}">
          <div class="card-head"><h2>${e(monthLabel(s.month))}${s.month === current ? ' <small class="pill">Now</small>' : ''}</h2>
            <span class="${s.leftover < 0 ? 'over' : 'ok'}">${s.leftover < 0 ? '−' : '+'}${money(Math.abs(s.leftover))}</span></div>
          <div class="stack-bar" aria-hidden="true">
            ${top.map((r) => `<span style="width:${(r.spent / base) * 100}%;background:${r.category.color}"></span>`).join('')}
          </div>
          <div class="month-meta">
            <span>In ${money(s.income)}</span><span>Out ${money(s.expenses)}</span>
            ${overs ? `<span class="over">${overs} over budget</span>` : ''}
          </div>
          ${top.length ? `<p class="muted small">${top.slice(0, 3).map((r) => `${e(r.category.emoji)} ${e(r.category.name)} ${money(r.spent)}`).join(' · ')}</p>` : '<p class="muted small">No entries</p>'}
        </a></li>`;
      }).join('')}
    </ul>`;
}
