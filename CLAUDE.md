# CLAUDE.md — Expense Tracker

Context for Claude Code sessions working on this repo.

## What this is
Offline-first PWA expense tracker. Code is hosted on GitHub Pages; **all user data lives on-device in IndexedDB** (`js/db.js`). No backend, no accounts, no network calls for data. Keep it that way unless the owner asks otherwise.

## Tech rules
- Vanilla HTML/CSS/ES modules. **No build step and no runtime dependencies** (GitHub Pages serves the repo root as-is). Dev-only tooling is fine if it isn't required to run the app.
- Hash routing (`#/route`) so deep links work on Pages without server rewrites.
- Pure logic goes in `js/logic/` (no DOM, no IndexedDB) so it stays testable with `node --test`.
- All writes go through `js/store.js`, which persists then calls `emit()`. Views with `export const live = true` re-render on change; forms set `live = false`.
- When adding/renaming any file, update the `ASSETS` list in `sw.js` **and bump `CACHE_VERSION`**, or installed phones keep the old code.
- Schema changes: bump `DB_VERSION` in `js/db.js` and migrate in `onupgradeneeded` using `req.oldVersion`. Never drop user data. Also bump `schema` in `exportData()` and keep `importData()` backward compatible.
- User style: no em dashes in UI copy.

## Data model (IndexedDB stores)
- `categories` {id, name, emoji, color, budget|null, builtIn, order}. `other` is the undeletable fallback.
- `transactions` {id, type: expense|income, name, amount, categoryId|null, date YYYY-MM-DD (local), note, recurringId|null, createdAt}
- `recurring` {id, type, name, amount, categoryId, note, frequency: monthly|semimonthly|biweekly|weekly, dayOfMonth, secondDay, startDate, lastGenerated, active}
- `merchants` {key (normalized name), name, type, categoryId, lastAmount, count, lastUsed}: auto-categorize memory
- `settings` {key, value}: currency, warnEnabled, warnAt

## Status
Built (v0.1.0, not yet tested on a device): home summary + donut, add/edit with required fields, auto-categorize, recurring engine + management, categories + budgets, over-budget/early-warning alerts, history, category detail + 6-month trend, JSON backup/restore, offline cache, light/dark.
Verified so far: 13 logic unit tests pass; headless Chromium smoke test of the main flows.

## Next steps (in order)
1. `npm test`, then `npm run serve` and click through every flow at a phone viewport (390x844).
2. `git init`, first commit, create the GitHub repo (`gh repo create`), push to `main`.
3. Repo Settings → Pages → Source: **GitHub Actions**; confirm the deploy workflow succeeds. Check the action versions in `.github/workflows/deploy.yml` are current.
4. Install on the phone (iOS: Share → Add to Home Screen), enable notifications, add a test budget and exceed it.
5. Add Playwright end-to-end tests for: add expense, required-field errors, auto-categorize repeat, recurring catch-up, over-budget alert, month navigation, backup round-trip.

## Backlog ideas
- Edit a recurring rule (amount/day) from the Recurring screen (currently pause/stop only).
- "Remind me to back up" nudge if no export in 30 days.
- Search/filter entries; CSV export.
- Swipe-to-delete on entry rows; undo toast.
- Optional end-to-end-encrypted sync (would need a backend; ask first).
