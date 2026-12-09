// Categories: list, create, edit (incl. monthly budget), delete.

import { state, addCategory, updateCategory, deleteCategory } from '../store.js';
import { categorySpent } from '../logic/budget.js';
import { openCategoryDialog } from '../components/categoryDialog.js';
import { toast } from '../components/toast.js';
import { escapeHtml as e, formatMoney, monthKey, todayISO } from '../utils.js';

export const live = true;

export function render(el) {
  const month = monthKey(todayISO());
  const money = (n) => formatMoney(n, state.settings.currency);
  const totalBudget = state.categories.reduce((a, c) => a + (c.budget || 0), 0);

  el.innerHTML = `
    <header class="topbar"><span></span><h1>Categories</h1><button class="link strong" data-act="add">+ New</button></header>
    <section class="card">
      <p class="muted">Tap a category to rename it, change its color, or set a monthly budget.
      ${totalBudget ? `Total budgeted: <strong>${money(totalBudget)}</strong>/month.` : ''}</p>
      <ul class="cat-list">
        ${state.categories.map((c) => {
          const spent = categorySpent(state.transactions, c.id, month);
          const over = c.budget && spent > c.budget;
          return `<li><button class="cat-row" data-id="${c.id}">
            <span class="tx-icon" style="--c:${c.color}">${e(c.emoji)}</span>
            <span class="cat-main"><span class="cat-line"><strong>${e(c.name)}</strong>
              <span class="${over ? 'over' : 'muted'}">${c.budget ? `${money(spent)} / ${money(c.budget)}` : 'No budget'}</span></span></span>
            <span class="chev">›</span>
          </button></li>`;
        }).join('')}
      </ul>
    </section>`;

  el.querySelector('[data-act="add"]').onclick = async () => {
    const res = await openCategoryDialog();
    if (res?.action === 'save') { await addCategory(res.data); toast(`Added ${res.data.name}`); }
  };
  el.querySelectorAll('[data-id]').forEach((b) => {
    b.onclick = async () => {
      const cat = state.categories.find((c) => c.id === b.dataset.id);
      const res = await openCategoryDialog(cat);
      if (res?.action === 'save') { await updateCategory(cat.id, res.data); toast('Category saved'); }
      if (res?.action === 'delete') {
        const n = await deleteCategory(cat.id);
        toast(`Deleted ${cat.name}${n ? `; ${n} entries moved to Other` : ''}`);
      }
    };
  });
}
