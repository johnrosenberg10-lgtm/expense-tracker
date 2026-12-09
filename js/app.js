// Entry point: loads data, runs recurring entries, and routes between screens (hash routing,
// so it works on GitHub Pages without server config).

import { init, subscribe, runRecurring } from './store.js';
import { toast } from './components/toast.js';
import * as home from './views/home.js';
import * as entry from './views/entry.js';
import * as categories from './views/categories.js';
import * as categoryDetail from './views/categoryDetail.js';
import * as history from './views/history.js';
import * as recurring from './views/recurring.js';
import * as settings from './views/settings.js';

const routes = [
  [/^\/$/, home, 'home'],
  [/^\/add$/, entry, null],
  [/^\/edit\/([\w-]+)$/, entry, null],
  [/^\/categories$/, categories, 'categories'],
  [/^\/category\/([\w-]+)$/, categoryDetail, 'home'],
  [/^\/history$/, history, 'history'],
  [/^\/recurring$/, recurring, 'settings'],
  [/^\/settings$/, settings, 'settings'],
];

const main = document.getElementById('app');
const tabbar = document.querySelector('.tabbar');
let currentView = null;
let currentCtx = null;

function parseHash() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

function render() {
  const { path, query } = parseHash();
  for (const [re, view, tab] of routes) {
    const m = path.match(re);
    if (!m) continue;
    currentView = view;
    currentCtx = { params: m.slice(1), query };
    tabbar.hidden = !!view.hideNav;
    document.body.classList.toggle('no-nav', !!view.hideNav);
    tabbar.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
    view.render(main, currentCtx);
    window.scrollTo(0, 0);
    return;
  }
  location.replace('#/');
}

async function start() {
  main.innerHTML = '<p class="loading">Loading…</p>';
  try {
    await init();
  } catch (err) {
    console.error(err);
    main.innerHTML = `<section class="card"><h2>Storage unavailable</h2>
      <p>This browser blocked local storage (private browsing can do this). Your data can't be saved here.</p></section>`;
    return;
  }

  // Live screens re-render whenever data changes (forms don't, so typing isn't lost).
  subscribe(() => { if (currentView?.live) currentView.render(main, currentCtx); });
  window.addEventListener('hashchange', render);
  render();

  // Catch up recurring entries when the app comes back to the foreground (e.g. left open overnight).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') runRecurring();
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const isUpdate = !!navigator.serviceWorker.controller; // false on first install
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        sw?.addEventListener('statechange', () => {
          if (sw.state === 'activated' && isUpdate) {
            toast('App updated. Reopen to use the latest version.');
          }
        });
      });
    }).catch((err) => console.warn('SW registration failed', err));
  });
}

start();
