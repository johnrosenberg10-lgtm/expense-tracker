// One row in a transaction list. Tapping it opens the edit screen.

import { state, getCategory } from '../store.js';
import { escapeHtml as e, formatMoney, formatDateShort } from '../utils.js';

export function txRow(t, returnTo = '#/') {
  const cat = t.type === 'expense' ? getCategory(t.categoryId) : null;
  const icon = t.type === 'income' ? '💵' : (cat?.emoji ?? '📦');
  const color = t.type === 'income' ? 'var(--ok)' : (cat?.color ?? 'var(--muted)');
  const sign = t.type === 'income' ? '+' : '−';
  const sub = [formatDateShort(t.date), t.type === 'income' ? 'Income' : cat?.name, t.recurringId ? '↻ Recurring' : '']
    .filter(Boolean).join(' · ');
  return `<li>
    <a class="tx-row" href="#/edit/${t.id}?return=${encodeURIComponent(returnTo)}">
      <span class="tx-icon" style="--c:${color}">${e(icon)}</span>
      <span class="tx-main"><strong>${e(t.name)}</strong><small>${e(sub)}</small></span>
      <span class="tx-amt ${t.type}">${sign}${formatMoney(t.amount, state.settings.currency)}</span>
    </a>
  </li>`;
}

export const sortTx = (list) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
