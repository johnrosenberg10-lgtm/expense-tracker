# Expense Tracker

A month-to-month expense tracker that installs on your phone like an app. The **code** lives in this GitHub repo and is served by GitHub Pages. Your **data** (expenses, income, categories, budgets) is stored only on the phone, in the browser's IndexedDB. Nothing is sent to a server.

## Features

| Area | What it does |
|---|---|
| **Home summary** | Income vs. spent vs. left for the month, a pie (donut) chart where each category takes its share of income and the remainder shows as "left over", budget bars per category, and the month's entries. Swipe through past months with ‹ ›. |
| **Quick add (+)** | Large center button. Opens: Expense/Income toggle → **Name** → **Category** → **Amount** → **Date** → Repeats → Note. Name, category, amount and date are required; the form won't save without them. |
| **Auto-categorize** | Every entry is remembered. Type "Netflix" again and the category and last amount fill in automatically. Partial names (3+ letters) offer a one-tap suggestion. |
| **Recurring** | Any expense or paycheck can repeat **monthly** (on day X), **twice a month** (e.g. 1st and 15th), **every 2 weeks**, or **weekly**. Due entries are logged automatically when the app opens. Pause, resume or stop from Settings → Recurring. |
| **Categories** | 11 pre-made (Rent & Housing, Utilities, Groceries, Dining Out, Transportation, Entertainment, Shopping, Health, Insurance, Personal, Other). Create your own with name, emoji and color. |
| **Budgets + alerts** | Set a monthly budget per category. Going over triggers an alert (in-app toast plus a phone notification if allowed). Optional early warning at 50/75/80/90%. |
| **History** | Every past month with income, spending, net and a category breakdown bar. Tap a month for the full summary, tap a category for its detail page and 6-month trend. |
| **Backup** | Export/restore a `.json` backup from Settings. |
| **Offline** | Works with no signal after first load (service worker cache). Light and dark mode. |

## Project structure

```
index.html              App shell + bottom tab bar with the center + button
manifest.webmanifest    Makes it installable (name, icons, colors)
sw.js                   Offline cache. Bump CACHE_VERSION on every release
css/styles.css          All styles (mobile-first, light/dark)
js/app.js               Startup + hash router
js/db.js                IndexedDB wrapper (on-device storage)
js/store.js             App state and every write (add/edit/delete, recurring, budgets, backup)
js/notifications.js     Budget alerts (toast + system notification)
js/logic/               Pure functions, unit-tested in Node
  recurring.js          Schedule math (monthly, semimonthly, biweekly, weekly)
  budget.js             Month summaries, threshold crossing
  autocat.js            Remembers name → category/amount
  defaults.js           Pre-made categories, colors, default settings
js/components/          Donut chart, toast, transaction row, category dialog
js/views/               home, entry (add/edit), categories, categoryDetail, history, recurring, settings
tests/                  node:test unit tests for js/logic
```

No framework and no build step: plain HTML, CSS and ES modules, so GitHub Pages serves the repo as-is.

## Run locally

```bash
npm test          # logic tests (Node 18+)
npm run serve     # http://localhost:5173
```

Open with a local server, not by double-clicking `index.html` (ES modules and the service worker need http).

## Publish on GitHub Pages

1. Create a repo and push this folder to `main`.
2. Repo **Settings → Pages → Source: GitHub Actions**. The included workflow (`.github/workflows/deploy.yml`) runs the tests and deploys.
3. The app will be at `https://<username>.github.io/<repo>/`.

## Install on your phone

- **iPhone (Safari):** open the URL → Share → **Add to Home Screen**. Open it from the Home Screen icon, then Settings → Notifications → **Turn on** (iOS 16.4+ only allows notifications for Home Screen apps).
- **Android (Chrome):** open the URL → menu → **Install app**.

## Important: how data storage works

- Data stays on the device and in that browser only. It does not sync between phones.
- Deleting the Home Screen app or clearing Safari/Chrome website data **erases it**. Use **Settings → Export backup** regularly.
- Updating the code on GitHub never touches your data.
- Budget alerts fire when an entry is saved or when the app opens and logs recurring entries. With no server, the app can't wake itself up to notify you while it's closed.
