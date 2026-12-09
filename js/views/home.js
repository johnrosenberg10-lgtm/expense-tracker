// Home: month summary. Income vs expenses, pie chart by category, budgets, recent entries.

import { state } from '../store.js';
import { summarizeMonth } from '../logic/budget.js';
import { donut } from '../components/donut.js';
import { txRow, sortTx } from '../components/txRow.js';
import { escapeHtml as e, formatMoney, monthKey, todayISO, shiftMonth, monthLabel } from '../utils.js';

export const live = true;

export function render(el, { query }) {
  const current = monthKey(todayISO());
  const month = /^\d{4}-\d{2}$/.test(query.m || '') && query.m <= current ? query.m : current;
  const s = summarizeMonth(state.transactions, state.categories, month);
  const money = (n) => formatMoney(n, state.settings.currency);
  const here = `#/?m=${month}`;

  // Pie: each category's spending plus whatever income is left over.
  const spentRows = s.byCategory.filter((r) => r.spent > 0);
  const slices = spentRows.map((r) => ({ label: r.category.name, value: r.spent, color: r.category.color }));
  if (s.leftover > 0) slices.push({ label: 'Left over', value: s.leftover, color: 'var(--leftover)' });
  const base = Math.max(s.income, s.expenses);
  const pct = (v) => (base ? `${Math.round((v / base) * 100)}%` : '');

  const empty = s.income === 0 && s.expenses === 0;
  const [top, bottom] = empty
    ? ['No entries', 'Tap + to add one']
    : s.leftover >= 0 ? [money(s.leftover), 'left this month'] : [money(-s.leftover), 'over income'];

  const overCount = s.byCategory.filter((r) => r.over).length;
  const rows = s.byCategory.filter((r) => r.spent > 0 || r.budget);
  const monthTx = sortTx(state.transactions.filter((t) => t.date.startsWith(month)));

  el.innerHTML = `
    <header class="topbar month-nav">
      <button class="icon-btn" data-go="${shiftMonth(month, -1)}" aria-label="Previous month">‹</button>
      <h1>${e(monthLabel(month))}</h1>
      <button class="icon-btn" data-go="${shiftMonth(month, 1)}" aria-label="Next month" ${month >= current ? 'disabled' : ''}>›</button>
    </header>

    ${overCount ? `<div class="banner danger">⚠️ ${overCount} ${overCount === 1 ? 'category is' : 'categories are'} over budget</div>` : ''}

    <section class="card summary">
      <div class="donut-wrap">${donut(slices, { centerTop: top, centerBottom: bottom, label: `Spending for ${monthLabel(month)}` })}</div>
      <div class="totals">
        <a class="total income" href="#/add?type=income"><small>Income</small><strong>${money(s.income)}</strong><span class="mini-link">+ Add pay</span></a>
        <div class="total expense"><small>Spent</small><strong>${money(s.expenses)}</strong><span>${s.income ? pct(s.expenses) + ' of income' : ''}</span></div>
        <div class="total ${s.leftover < 0 ? 'neg' : 'left'}"><small>${s.leftover < 0 ? 'Over' : 'Left'}</small><strong>${money(Math.abs(s.leftover))}</strong></div>
      </div>
      ${slices.length ? `<ul class="legend">
        ${slices.map((sl) => `<li><i style="background:${sl.color}"></i>${e(sl.label)} <b>${pct(sl.value)}</b></li>`).join('')}
      </ul>` : ''}
    </section>

    <section class="card">
      <div class="card-head"><h2>Categories</h2><a href="#/categories" class="link">Budgets</a></div>
      ${rows.length ? `<ul class="cat-list">${rows.map((r) => catRow(r, month, money)).join('')}</ul>`
        : '<p class="muted">No spending yet this month.</p>'}
    </section>

    <section class="card">
      <div class="card-head"><h2>Entries</h2><span class="muted">${monthTx.length}</span></div>
      ${monthTx.length ? `<ul class="tx-list">${monthTx.slice(0, 12).map((t) => txRow(t, here)).join('')}</ul>
        ${monthTx.length > 12 ? '<button class="btn ghost block" data-act="all">Show all</button>' : ''}`
        : '<p class="muted">Nothing logged for this month.</p>'}
    </section>`;

  el.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => { location.hash = `#/?m=${b.dataset.go}`; };
  });
  el.querySelector('[data-act="all"]')?.addEventListener('click', (ev) => {
    ev.target.previousElementSibling.innerHTML = monthTx.map((t) => txRow(t, here)).join('');
    ev.target.remove();
  });
}

function catRow(r, month, money) {
  const c = r.category;
  const ratio = r.budget ? Math.min(r.spent / r.budget, 1) : 0;
  const status = r.over ? 'over' : r.pctOfBudget >= (state.settings.warnAt ?? 0.8) ? 'warn' : '';
  return `<li>
    <a class="cat-row" href="#/category/${c.id}?m=${month}">
      <span class="tx-icon" style="--c:${c.color}">${e(c.emoji)}</span>
      <span class="cat-main">
        <span class="cat-line"><strong>${e(c.name)}</strong>
          <span class="${status}">${money(r.spent)}${r.budget ? ` <small>/ ${money(r.budget)}</small>` : ''}</span></span>
        ${r.budget ? `<span class="bar ${status}"><span style="width:${ratio * 100}%;--c:${c.color}"></span></span>` : ''}
      </span>
    </a>
  </li>`;
}
