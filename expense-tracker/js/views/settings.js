// Settings: currency, budget alerts, notifications, recurring, backup/restore, erase.

import { state, setSetting, exportData, importData, eraseAll } from '../store.js';
import { enableNotifications, notificationPermission } from '../notifications.js';
import { toast } from '../components/toast.js';
import { todayISO } from '../utils.js';

export const live = true;

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'MXN', 'JPY', 'INR', 'BRL', 'CHF'];

export function render(el) {
  const perm = notificationPermission();
  const permText = {
    granted: 'On',
    denied: 'Blocked in system settings',
    default: 'Off',
    unsupported: 'Not supported here. On iPhone, add the app to your Home Screen first.',
  }[perm];
  const s = state.settings;

  el.innerHTML = `
    <header class="topbar"><span></span><h1>Settings</h1><span></span></header>

    <section class="card">
      <h2>General</h2>
      <label class="field"><span>Currency</span>
        <select name="currency">${CURRENCIES.map((c) => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </label>
      <a class="list-link" href="#/recurring">↻ Recurring expenses & pay <span class="chev">›</span></a>
      <a class="list-link" href="#/categories">🏷️ Categories & budgets <span class="chev">›</span></a>
    </section>

    <section class="card">
      <h2>Budget alerts</h2>
      <div class="switch-row"><span><strong>Notifications</strong><br><small class="muted">${permText}</small></span>
        ${perm === 'default' ? '<button class="btn small primary" data-act="notify">Turn on</button>' : ''}</div>
      <label class="switch-row"><span><strong>Early warning</strong><br><small class="muted">Heads-up before you go over</small></span>
        <input type="checkbox" role="switch" name="warnEnabled" ${s.warnEnabled ? 'checked' : ''}></label>
      <label class="field" ${s.warnEnabled ? '' : 'hidden'}><span>Warn at</span>
        <select name="warnAt">${[0.5, 0.75, 0.8, 0.9].map((v) => `<option value="${v}" ${v === s.warnAt ? 'selected' : ''}>${v * 100}% of budget</option>`).join('')}</select>
      </label>
      <p class="hint">You always get an in-app alert when a category goes over budget.</p>
    </section>

    <section class="card">
      <h2>Your data</h2>
      <p class="muted small">Everything is stored only on this device. Back up regularly, since clearing browser data or deleting the app erases it.</p>
      <button class="btn block" data-act="export">⬇︎ Export backup (.json)</button>
      <label class="btn block">⬆︎ Restore from backup<input type="file" accept="application/json,.json" hidden data-act="import"></label>
      <button class="btn danger block" data-act="erase">Erase all data</button>
    </section>

    <p class="hint center">Expense Tracker v0.1.0 · ${state.transactions.length} entries stored</p>`;

  el.querySelector('[name="currency"]').onchange = (ev) => setSetting('currency', ev.target.value);
  el.querySelector('[name="warnEnabled"]').onchange = (ev) => setSetting('warnEnabled', ev.target.checked);
  el.querySelector('[name="warnAt"]').onchange = (ev) => setSetting('warnAt', Number(ev.target.value));

  el.querySelector('[data-act="notify"]')?.addEventListener('click', async () => {
    const res = await enableNotifications();
    toast(res === 'granted' ? 'Notifications on' : 'Notifications not enabled', res === 'granted' ? 'info' : 'warn');
    render(el);
  });

  el.querySelector('[data-act="export"]').onclick = () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: `expenses-backup-${todayISO()}.json`,
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  el.querySelector('[data-act="import"]').onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    if (!confirm('Restoring replaces everything currently in the app. Continue?')) return;
    try {
      await importData(JSON.parse(await file.text()));
      toast('Backup restored');
    } catch (err) {
      toast(err.message || 'Could not read that file', 'error');
    }
  };

  el.querySelector('[data-act="erase"]').onclick = async () => {
    if (!confirm('Erase ALL entries, categories, and settings on this device? This cannot be undone.')) return;
    if (prompt('Type ERASE to confirm') !== 'ERASE') return;
    await eraseAll();
    toast('All data erased');
    location.hash = '#/';
  };
}
