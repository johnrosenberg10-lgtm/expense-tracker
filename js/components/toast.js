// In-app toast messages (always shown, even when system notifications are off).

export function toast(message, kind = 'info', ms = 3200) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.setAttribute('role', kind === 'error' || kind === 'warn' ? 'alert' : 'status');
  el.textContent = message;
  host.append(el);
  // Keep at most 2 on screen so they never bury the form.
  while (host.children.length > 2) host.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, ms);
}
