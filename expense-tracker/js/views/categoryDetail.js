// Category detail: one category for one month, with budget status, 6-month trend, and its entries.

import { state, getCategory, updateCategory, deleteCategory } from '../store.js';
import { categorySpent } from '../logic/budget.js';
import { openCategoryDialog } from '../components/categoryDialog.js';
import { txRow, sortTx } from '../components/txRow.js';
import { toast } from '../components/toast.js';
import { escapeHtml as e, formatMoney, monthKey, todayISO, shiftMonth, monthLabel } from '../utils.js';

export const live = true;

export function render(el, { params, query }) {
  const cat = getCategory(params[0]);
  if (!cat) { location.hash = '#/categories'; return; }
  const current = monthKey(todayISO());
  const month = /^\d{4}-\d{2}$/.test(query.m || '') && query.m <= current ? query.m : current;
  const money = (n) => formatMoney(n, state.settings.currency);
  const here = `#/category/${cat.id}?m=${month}`;

  const spent = categorySpent(state.transactions, cat.id, month);
  const list = sortTx(state.transactions.filter((t) => t.type === 'expense' && t.categoryId === cat.id && t.date.startsWith(month)));
  const trend = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5))
    .map((m) => ({ m, v: categorySpent(state.transactions, cat.id, m) }));
  const max = Math.max(cat.budget || 0, ...trend.map((t) => t.v), 1);
  const over = cat.budget && spent > cat.budget;

  el.innerHTML = `
    <header class="topbar">
      <a class="link" href="#/?m=${month}">‹ Back</a>
      <h1>${e(cat.emoji)} ${e(cat.name)}</h1>
      <button class="link" data-act="edit">Edit</button>
    </header>

    <div class="month-nav sub">
      <a class="icon-btn" href="#/category/${cat.id}?m=${shiftMonth(month, -1)}" aria-label="Previous month">‹</a>
      <span>${e(monthLabel(month))}</span>
      ${month < current ? `<a class="icon-btn" href="#/category/${cat.id}?m=${shiftMonth(month, 1)}" aria-label="Next month">›</a>` : '<span style="width:40px" aria-hidden="true"></span>'}
    </div>

    <section class="card">
      <div class="stat-row">
        <div><small>Spent</small><strong class="${over ? 'over' : ''}">${money(spent)}</strong></div>
        <div><small>Budget</small><strong>${cat.budget ? money(cat.budget) : '—'}</strong></div>
        <div><small>${over ? 'Over by' : 'Remaining'}</small><strong class="${over ? 'over' : ''}">${cat.budget ? money(Math.abs(cat.budget - spent)) : '—'}</strong></div>
      </div>
      ${cat.budget ? `<span class="bar big ${over ? 'over' : ''}"><span style="width:${Math.min(spent / cat.budget, 1) * 100}%;--c:${cat.color}"></span></span>`
        : '<button class="btn ghost block" data-act="edit">Set a monthly budget</button>'}
    </section>

    <section class="card">
      <h2>Last 6 months</h2>
      <div class="trend" role="img" aria-label="Spending trend">
        ${trend.map((t) => `<a class="trend-col ${t.m === month ? 'current' : ''}" href="#/category/${cat.id}?m=${t.m}">
          <span class="trend-val">${t.v ? money(t.v).replace(/\.\d\d$/, '') : ''}</span>
          <span class="trend-track"><span class="trend-bar ${cat.budget && t.v > cat.budget ? 'over' : ''}" style="height:${(t.v / max) * 100}%;--c:${cat.color}"></span></span>
          <small>${e(monthLabel(t.m, { month: 'short' }))}</small>
        </a>`).join('')}
      </div>
      ${cat.budget ? `<p class="hint">Bars in red went over the ${money(cat.budget)} budget.</p>` : ''}
    </section>

    <section class="card">
      <div class="card-head"><h2>Entries</h2><a class="link" href="#/add?cat=${cat.id}&return=${encodeURIComponent(here)}">+ Add</a></div>
      ${list.length ? `<ul class="tx-list">${list.map((t) => txRow(t, here)).join('')}</ul>` : '<p class="muted">No entries this month.</p>'}
    </section>`;

  el.querySelectorAll('[data-act="edit"]').forEach((b) => {
    b.onclick = async () => {
      const res = await openCategoryDialog(cat);
      if (res?.action === 'save') { await updateCategory(cat.id, res.data); toast('Category saved'); }
      if (res?.action === 'delete') { await deleteCategory(cat.id); location.hash = '#/categories'; }
    };
  });
}
