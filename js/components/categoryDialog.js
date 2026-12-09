// Bottom-sheet dialog to create or edit a category (name, emoji, color, monthly budget).
// Resolves to { action: 'save', data } | { action: 'delete' } | null (cancelled).

import { state } from '../store.js';
import { COLOR_SWATCHES, FALLBACK_CATEGORY_ID } from '../logic/defaults.js';
import { escapeHtml as e, parseAmount, normalizeName } from '../utils.js';

export function openCategoryDialog(existing = null) {
  return new Promise((resolve) => {
    const used = new Set(state.categories.map((c) => c.color));
    const color = existing?.color ?? COLOR_SWATCHES.find((c) => !used.has(c)) ?? COLOR_SWATCHES[0];
    const canDelete = existing && existing.id !== FALLBACK_CATEGORY_ID;

    const dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    dlg.innerHTML = `
      <form novalidate>
        <header class="sheet-head">
          <button type="button" class="link" data-act="cancel">Cancel</button>
          <h2>${existing ? 'Edit category' : 'New category'}</h2>
          <button type="submit" class="link strong">Save</button>
        </header>
        <div class="row-2">
          <label class="field emoji-field"><span>Icon</span>
            <input name="emoji" maxlength="4" value="${e(existing?.emoji ?? '🏷️')}" aria-label="Emoji icon">
          </label>
          <label class="field grow"><span>Name <b class="req">*</b></span>
            <input name="name" required maxlength="30" value="${e(existing?.name ?? '')}" placeholder="e.g. Pets">
            <small class="err" data-err="name"></small>
          </label>
        </div>
        <fieldset class="field"><legend>Color</legend>
          <div class="swatches">
            ${COLOR_SWATCHES.map((c) => `<label class="swatch" style="--c:${c}">
              <input type="radio" name="color" value="${c}" ${c === color ? 'checked' : ''} aria-label="${c}"></label>`).join('')}
          </div>
        </fieldset>
        <label class="field"><span>Monthly budget (optional)</span>
          <input name="budget" inputmode="decimal" placeholder="e.g. 500" value="${existing?.budget ?? ''}">
          <small class="hint">You'll get an alert when spending in this category goes over.</small>
          <small class="err" data-err="budget"></small>
        </label>
        ${canDelete ? '<button type="button" class="btn danger block" data-act="delete">Delete category</button><p class="hint center">Its entries move to “Other”.</p>' : ''}
      </form>`;
    document.body.append(dlg);
    dlg.showModal();

    const form = dlg.querySelector('form');
    const done = (val) => { dlg.close(); dlg.remove(); resolve(val); };
    const setErr = (k, msg) => { form.querySelector(`[data-err="${k}"]`).textContent = msg; };

    dlg.addEventListener('cancel', (ev) => { ev.preventDefault(); done(null); });
    form.querySelector('[data-act="cancel"]').onclick = () => done(null);
    form.querySelector('[data-act="delete"]')?.addEventListener('click', () => {
      if (confirm(`Delete “${existing.name}”? Its entries will move to “Other”.`)) done({ action: 'delete' });
    });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const name = String(fd.get('name')).trim();
      const budgetRaw = String(fd.get('budget')).trim();
      const budget = budgetRaw ? parseAmount(budgetRaw) : null;
      let ok = true;
      setErr('name', ''); setErr('budget', '');
      if (!name) { setErr('name', 'Name is required'); ok = false; }
      else if (state.categories.some((c) => c.id !== existing?.id && normalizeName(c.name) === normalizeName(name))) {
        setErr('name', 'A category with this name already exists'); ok = false;
      }
      if (budgetRaw && !(budget > 0)) { setErr('budget', 'Enter a positive amount or leave blank'); ok = false; }
      if (!ok) return;
      done({ action: 'save', data: { name, emoji: String(fd.get('emoji')).trim() || '🏷️', color: fd.get('color'), budget } });
    });
  });
}
