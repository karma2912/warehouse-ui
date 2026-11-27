# Warehouse UI

> Draft. The full README (overview, hosted URLs, setup, limitations) and `DESIGN.md` /
> `AI_USAGE.md` come in the documentation step. This draft covers the end-to-end tests.

React + TypeScript + MUI front end for the warehouse management take-home.
API repository and setup: **https://github.com/karma2912/warehouse-api** (see its README).

- Node.js `^20.19.0 || >=22.12.0` (developed and tested on 22, see `.nvmrc`).
- `npm install`, then `npm start` (Vite dev server; honours `HOST` / `PORT`, default
  `127.0.0.1:5173`). The API URL is read from `VITE_API_BASE_URL`, else `API_BASE_URL`,
  else `REACT_APP_API_BASE_URL` (default `http://127.0.0.1:8000`).

## E2E tests

Playwright end-to-end tests live in [`e2e/`](e2e). They drive the **running** UI in
Chromium and also call the **running** API directly, to prepare data and to check
the backend after each UI action. Playwright never starts a server (there is no
`webServer` config). Start the API (migrated + `seed_demo`) and the UI first.

### Install Chromium (once)

```bash
npm install
npm run test:install        # = playwright install chromium
```

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `UI_BASE_URL` (or `BASE_URL`) | `http://127.0.0.1:5173` | UI under test |
| `API_BASE_URL` (or `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`) | `http://127.0.0.1:8000` | API for data prep and backend checks |
| `EVAL_ADMIN_USERNAME` / `EVAL_ADMIN_PASSWORD` | – (required) | demo admin, same values `seed_demo` used |
| `EVAL_AUDITOR_USERNAME` / `EVAL_AUDITOR_PASSWORD` | – (required) | demo auditor |
| `EVAL_TECHNICIAN_USERNAME` / `EVAL_TECHNICIAN_PASSWORD` | – (required) | demo technician |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | `test-results/results.json` | full JSON report |

If any `EVAL_*` variable is missing, the run stops at once with a message naming the
missing variables (exit code 1). The global setup also checks that `/health/` and the
UI respond, and that each demo account can log in with its expected role.
For your own runs you can put the values in an uncommitted `.env.e2e` (copy
[`.env.e2e.example`](.env.e2e.example)). Real environment variables take precedence.

### Command

```bash
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 \
EVAL_ADMIN_USERNAME=demo_admin EVAL_ADMIN_PASSWORD=... \
EVAL_AUDITOR_USERNAME=demo_auditor EVAL_AUDITOR_PASSWORD=... \
EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD=... \
npm test                    # = playwright test (non-interactive, exit code 0/1)
```

Reporters: `list` (console), `json` (full report) and `html` (`playwright-report/`, open
with `npm run test:report`). Settings: one worker, no retries (a flaky test shows up as a
failure), 60 s per test, 10 s per assertion. A trace and screenshot are kept for failed
tests in `test-results/` (git-ignored). Traces record typed values, including
passwords, so don't share them.

### What is covered

25 tests in 9 specs, Chromium only (one project; the phone test sets a 375×812 touch
viewport):

| Spec | What it proves | Roles |
| --- | --- | --- |
| `auth` | each role sees exactly its navigation and role chip; wrong password → clear error, no session; deep link → login → back to the page; logout revokes the token on the API and protected pages redirect | all three |
| `map-operations` | load via the dialog → toast, cell occupied with the number, details panel values; API confirms the stored pallet. Unload via panel + confirm → cell free; API shows `unloaded` and load + unload movements. All 25 cells match the API; legend; A1 is a non-clickable transfer point | technician |
| `validation-and-conflicts` | client validation blocks bad input and sends no request. Another session takes the cell just before submit → server 409 shown in the dialog, no second pallet (API check). Same case once the screen already knows → client blocks it. Duplicate in-stock pallet number → clear message, nothing created | technician (+ admin as "other session") |
| `permissions` | auditor: no Load/Unload/"Load here", `/users` → 403 page; API 403 for auditor load/unload/users. Technician: `/dashboard`, `/users` → 403 page; API 403. No token → API 401 | auditor, technician |
| `live-sync` | two browser contexts: a technician's load and unload appear on an auditor's open map **within 5 s** | technician, auditor |
| `dashboard` | summary cards = `/api/dashboard/` = map counts; 7 history rows equal the API (today = live); chart and definition shown; a pallet loaded during the test appears in stock (searchable, details without actions) and in recent movements | auditor |
| `user-admin` | create a technician → they log in elsewhere → remove access ends their open session and blocks login → restore → reset password ends the session, old password fails, new one works → access removed again; own row's role/access actions disabled with explanation, API 409 | admin (+ created user) |
| `mobile` | 375 px: no horizontal scroll, all cells inside the screen and ≥ 44 px, tap opens a full-width bottom sheet; navigation via the menu drawer | technician, auditor |
| `shuttle` | identifier, status and battery equal `/api/shuttle/` | all three |

**Data and repeatability.** Tests never assume which cells are free: they ask the API.
Each test creates its own uniquely named data: pallets `E2E-<time>-<random>` (never
the reserved `PLT-DEMO-`) and users `e2e_…`. Created data is registered with a cleanup
fixture that runs in teardown, also when a test fails. It unloads the test's pallets by
id, so nobody else's pallet is touched, and removes access for its users (users are
never deleted). A global setup sweep also clears suite leftovers if an earlier run was
killed mid-test, and reports what it found. The suite passes on a fresh database and
when run again on the same database.

**The conflict test.** It holds the map's next poll with `page.route` while the
other session loads. This reproduces the stale-screen window that polling always has,
so the test hits the server's 409 deterministically.

### Latest results

25 passed, 0 failed, 0 skipped, in two consecutive evaluator-style runs. The first ran
on a fresh database, the second without reseeding. Each took about 86 s. Details,
environment and known gaps are in [`e2e/results/README.md`](e2e/results/README.md). The
JSON report is [`e2e/results/latest-results.json`](e2e/results/latest-results.json).

### UI `evaluation.json`

None. The UI needs no extra environment or setup: the evaluator's `HOST`, `PORT` and
API URL variables are read directly. The API repository's `evaluation.json` sets the
API environment and runs `seed_demo`.
