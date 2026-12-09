// Add / edit an expense or income entry.
// Order on screen: type toggle, Name (top), Category, Amount, Date, Repeats, Note.
// Name, category (expenses), amount and date are required.

import {
  state, getCategory, addTransaction, updateTransaction, deleteTransaction, addRecurring, addCategory,
} from '../store.js';
import { suggest } from '../logic/autocat.js';
import { FREQUENCIES, describeRule } from '../logic/recurring.js';
import { openCategoryDialog } from '../components/categoryDialog.js';
import { toast } from '../components/toast.js';
import { escapeHtml as e, todayISO, parseISO, parseAmount, formatMoney, formatDateShort } from '../utils.js';

export const live = false; // don't wipe the form while typing
export const hideNav = true;

export function render(el, { params, query }) {
  const editing = params[0] ? state.transactions.find((t) => t.id === params[0]) : null;
  if (params[0] && !editing) { location.hash = '#/'; return; }
  const returnTo = query.return || '#/';
  const rule = editing?.recurringId ? state.recurring.find((r) => r.id === editing.recurringId) : null;

  const f = {
    type: editing?.type ?? (query.type === 'income' ? 'income' : 'expense'),
    categoryId: editing?.categoryId ?? (getCategory(query.cat) ? query.cat : ''),
  };
  let categoryTouched = !!editing || !!f.categoryId;
  let amountTouched = !!editing;
  const date = editing?.date ?? todayISO();

  el.innerHTML = `
    <form class="entry" novalidate>
      <header class="topbar">
        <button type="button" class="link" data-act="cancel">Cancel</button>
        <h1 data-title></h1>
        <button type="submit" class="link strong">Save</button>
      </header>

      <div class="seg" role="radiogroup" aria-label="Entry type">
        <button type="button" role="radio" data-type="expense">Expense</button>
        <button type="button" role="radio" data-type="income">Income</button>
      </div>

      <label class="field">
        <span data-name-label></span>
        <input name="name" required maxlength="60" autocomplete="off" list="name-list" value="${e(editing?.name ?? '')}" enterkeyhint="next">
        <small class="hint" data-hint></small>
        <small class="err" data-err="name"></small>
      </label>
      <datalist id="name-list"></datalist>

      <fieldset class="field" data-cat-field>
        <legend>Category <b class="req">*</b></legend>
        <div class="chips" data-chips></div>
        <small class="err" data-err="category"></small>
      </fieldset>

      <div class="row-2">
        <label class="field grow"><span>Amount <b class="req">*</b></span>
          <input name="amount" inputmode="decimal" placeholder="0.00" value="${editing ? editing.amount.toFixed(2) : ''}" class="amount-input">
          <small class="err" data-err="amount"></small>
        </label>
        <label class="field grow"><span>Date <b class="req">*</b></span>
          <input type="date" name="date" required value="${date}">
          <small class="err" data-err="date"></small>
        </label>
      </div>

      ${editing ? (rule
        ? `<p class="note-box">↻ Part of a recurring series (${e(describeRule(rule))}). Changes here affect only this entry. <a href="#/recurring">Manage recurring</a></p>`
        : '')
      : `<section class="field recur">
          <label class="switch-row"><span><strong>Repeats</strong><small class="muted"> Log this automatically</small></span>
            <input type="checkbox" name="recurring" role="switch"></label>
          <div class="recur-opts" hidden>
            <label class="field"><span>How often</span>
              <select name="frequency">${Object.entries(FREQUENCIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
            </label>
            <div class="row-2" data-days>
              <label class="field grow"><span>Day of month</span><input type="number" name="day1" min="1" max="31" inputmode="numeric"></label>
              <label class="field grow" data-day2><span>Second day</span><input type="number" name="day2" min="1" max="31" inputmode="numeric" value="15"></label>
            </div>
            <small class="err" data-err="recur"></small>
            <p class="hint" data-recur-desc></p>
          </div>
        </section>`}

      <label class="field"><span>Note <small class="muted">(optional)</small></span>
        <input name="note" maxlength="120" value="${e(editing?.note ?? '')}">
      </label>

      ${editing ? '<button type="button" class="btn danger block" data-act="delete">Delete entry</button>' : ''}
      <button type="submit" class="btn primary block save-bottom">Save</button>
    </form>`;

  const form = el.querySelector('form');
  const $ = (sel) => form.querySelector(sel);
  const nameInput = form.elements.name;
  const amountInput = form.elements.amount;
  const dateInput = form.elements.date;
  const hint = $('[data-hint]');
  const setErr = (k, msg) => { const n = $(`[data-err="${k}"]`); if (n) n.textContent = msg; };

  // ----- type toggle -----
  function applyType() {
    form.querySelectorAll('[data-type]').forEach((b) => {
      const on = b.dataset.type === f.type;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on);
    });
    $('[data-title]').textContent = `${editing ? 'Edit' : 'New'} ${f.type}`;
    $('[data-name-label]').innerHTML = `${f.type === 'income' ? 'Income source' : 'Expense name'} <b class="req">*</b>`;
    nameInput.placeholder = f.type === 'income' ? 'e.g. Paycheck' : 'e.g. Netflix';
    $('[data-cat-field]').hidden = f.type === 'income';
    form.querySelector('#name-list').innerHTML = Object.values(state.merchants)
      .filter((m) => m.type === f.type)
      .sort((a, b) => b.count - a.count)
      .map((m) => `<option value="${e(m.name)}"></option>`).join('');
    updateRecurDesc();
  }
  form.querySelectorAll('[data-type]').forEach((b) => {
    b.onclick = () => { f.type = b.dataset.type; setErr('category', ''); applyType(); suggestFromName(); };
  });

  // ----- categories -----
  function renderChips() {
    $('[data-chips]').innerHTML = state.categories.map((c) => `
      <button type="button" class="chip ${c.id === f.categoryId ? 'selected' : ''}" data-cat="${c.id}"
        style="--c:${c.color}" aria-pressed="${c.id === f.categoryId}"><span>${e(c.emoji)}</span>${e(c.name)}</button>`).join('')
      + '<button type="button" class="chip add" data-act="new-cat">+ New</button>';
  }
  function selectCat(id) {
    f.categoryId = id;
    form.querySelectorAll('[data-cat]').forEach((b) => {
      const on = b.dataset.cat === id;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on);
    });
    setErr('category', '');
  }
  $('[data-chips]').addEventListener('click', async (ev) => {
    const chip = ev.target.closest('button');
    if (!chip) return;
    if (chip.dataset.act === 'new-cat') {
      const res = await openCategoryDialog();
      if (res?.action === 'save') {
        const c = await addCategory(res.data);
        renderChips();
        categoryTouched = true;
        selectCat(c.id);
      }
      return;
    }
    categoryTouched = true;
    selectCat(chip.dataset.cat);
  });

  // ----- auto-categorize from the name -----
  function suggestFromName() {
    hint.textContent = '';
    if (editing) return;
    const s = suggest(state.merchants, nameInput.value, f.type);
    if (!s) return;
    const cat = f.type === 'expense' ? getCategory(s.categoryId) : null;
    if (s.match === 'exact') {
      if (cat && !categoryTouched) selectCat(cat.id);
      if (!amountTouched && s.lastAmount) amountInput.value = s.lastAmount.toFixed(2);
      hint.textContent = `✓ Filled from last time${cat ? `: ${cat.emoji} ${cat.name}` : ''}, ${formatMoney(s.lastAmount, state.settings.currency)}`;
    } else {
      hint.innerHTML = `<button type="button" class="suggest">Use “${e(s.name)}”${cat ? ` · ${e(cat.emoji)} ${e(cat.name)}` : ''}</button>`;
      hint.querySelector('button').onclick = () => { nameInput.value = s.name; suggestFromName(); };
    }
  }
  nameInput.addEventListener('input', () => { setErr('name', ''); suggestFromName(); });
  amountInput.addEventListener('input', () => { amountTouched = true; setErr('amount', ''); });

  // ----- recurring options -----
  const recurBox = form.elements.recurring;
  function updateRecurUI() {
    if (!recurBox) return;
    const opts = $('.recur-opts');
    opts.hidden = !recurBox.checked;
    const freq = form.elements.frequency.value;
    $('[data-days]').hidden = !(freq === 'monthly' || freq === 'semimonthly');
    $('[data-day2]').hidden = freq !== 'semimonthly';
    if (!form.elements.day1.value) form.elements.day1.value = parseISO(dateInput.value || todayISO()).getDate();
    updateRecurDesc();
  }
  function scheduleFromForm() {
    const frequency = form.elements.frequency.value;
    return {
      frequency,
      dayOfMonth: Number(form.elements.day1.value) || null,
      secondDay: frequency === 'semimonthly' ? Number(form.elements.day2.value) || null : null,
    };
  }
  function updateRecurDesc() {
    if (!recurBox?.checked) return;
    const sch = scheduleFromForm();
    const d = dateInput.value;
    if (!d) return;
    const desc = describeRule({ ...sch, startDate: d });
    $('[data-recur-desc]').textContent =
      `First ${f.type} logged on ${formatDateShort(d)}, then ${lowerFirst(desc)}. Upcoming ones are added automatically when you open the app.`;
  }
  if (recurBox) {
    recurBox.onchange = updateRecurUI;
    form.elements.frequency.onchange = updateRecurUI;
    form.elements.day1.oninput = updateRecurDesc;
    form.elements.day2.oninput = updateRecurDesc;
  }
  dateInput.addEventListener('change', () => { setErr('date', ''); updateRecurDesc(); });

  // ----- validation + save -----
  function validate() {
    const data = {
      type: f.type,
      name: nameInput.value.trim(),
      amount: parseAmount(amountInput.value),
      categoryId: f.type === 'expense' ? f.categoryId : null,
      date: dateInput.value,
      note: form.elements.note.value,
    };
    const errors = {};
    if (!data.name) errors.name = 'Give this entry a name';
    if (f.type === 'expense' && !getCategory(data.categoryId)) errors.category = 'Pick a category';
    if (!(data.amount > 0)) errors.amount = 'Enter an amount above 0';
    else if (data.amount >= 1e9) errors.amount = 'That amount is too large';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) errors.date = 'Pick a date';
    let schedule = null;
    if (recurBox?.checked) {
      schedule = scheduleFromForm();
      const okDay = (n) => Number.isInteger(n) && n >= 1 && n <= 31;
      if ((schedule.frequency === 'monthly' || schedule.frequency === 'semimonthly') && !okDay(schedule.dayOfMonth)) errors.recur = 'Day must be 1 to 31';
      if (schedule.frequency === 'semimonthly' && (!okDay(schedule.secondDay) || schedule.secondDay === schedule.dayOfMonth)) errors.recur = 'Pick two different days, 1 to 31';
    }
    ['name', 'category', 'amount', 'date', 'recur'].forEach((k) => setErr(k, errors[k] || ''));
    return { data, schedule, errors };
  }

  let saving = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const { data, schedule, errors } = validate();
    const firstErr = Object.keys(errors)[0];
    if (firstErr) {
      ({ name: nameInput, amount: amountInput, date: dateInput }[firstErr])?.focus();
      if (firstErr === 'category') $('[data-cat-field]').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Repeat entries keep the spelling used the first time ("netflix" -> "Netflix").
    const known = suggest(state.merchants, data.name, data.type);
    if (!editing && known?.match === 'exact') data.name = known.name;
    saving = true;
    try {
      const money = formatMoney(data.amount, state.settings.currency);
      const where = data.type === 'expense' ? getCategory(data.categoryId).name : 'income';
      if (editing) {
        await updateTransaction(editing.id, data);
        toast('Saved');
      } else if (schedule) {
        const r = await addRecurring(data, schedule);
        toast(`${money} to ${where}, ${lowerFirst(describeRule(r))}`);
      } else {
        await addTransaction(data);
        toast(`Logged ${money} to ${where}`);
      }
      location.hash = returnTo;
    } catch (err) {
      console.error(err);
      toast(`Couldn't save: ${err.message}`, 'error');
      saving = false;
    }
  });

  $('[data-act="cancel"]').onclick = () => { location.hash = returnTo; };
  $('[data-act="delete"]')?.addEventListener('click', async () => {
    if (!confirm(`Delete “${editing.name}”?`)) return;
    await deleteTransaction(editing.id);
    toast('Entry deleted');
    location.hash = returnTo;
  });

  renderChips();
  applyType();
  if (!editing) setTimeout(() => nameInput.focus(), 50);
}

const lowerFirst = (str) => str.charAt(0).toLowerCase() + str.slice(1);
