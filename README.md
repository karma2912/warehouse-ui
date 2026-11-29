# Warehouse Management — UI

Web app for a 5×5 warehouse floor served by one shuttle. Technicians load pallets from
the transfer point A1 into storage locations and unload them back to A1. Auditors
inspect occupancy and 7-day history on a dashboard. Admins manage users and access.
Everyone sees the live map, pallet details and the shuttle status.

This repository is the **React + TypeScript front end and the Playwright end-to-end
suite**, and holds the main project documents. The Django REST Framework back end is a
separate repository.

| | |
| --- | --- |
| UI repository | https://github.com/karma2912/warehouse-ui (this one) |
| API repository | https://github.com/karma2912/warehouse-api ([setup README](https://github.com/karma2912/warehouse-api#readme)) |
| Hosted UI | https://warehouse-ui-beige.vercel.app |
| Browser login | https://warehouse-ui-beige.vercel.app/login |
| Hosted API | https://warehouse-api-3c6n.onrender.com (health: [`/health/`](https://warehouse-api-3c6n.onrender.com/health/)) |
| Design | [DESIGN.md](DESIGN.md): interpretation, architecture, data model, auth, concurrency, history definition, trade-offs |
| AI usage | [AI_USAGE.md](AI_USAGE.md) |

**Demo accounts (hosted):** `demo_admin`, `demo_auditor`, `demo_technician`. Their
passwords are submitted separately and are not in this repository. The hosted API
sleeps when idle (free tier), so the **first login can take 30–60 s**. The login page
says so and keeps retrying.

## Features

- **Map:** 25 cells with labels and a legend. Free = green + "FREE", occupied = red +
  "OCCUPIED" + pallet number, A1 = striped blue-grey "TRANSFER". Click a cell for pallet
  details and its movement history. Refreshes every 3 s, so other sessions' changes
  appear within 5 s.
- **Load** (technician, admin): dialog with pallet number, barcode, product, quantity and
  a destination from the free cells. Validation happens on the client and again on the
  server. Conflicts (cell taken meanwhile, duplicate number or barcode) get a clear
  message and the map refreshes.
- **Unload** (technician, admin): from the details panel, with confirmation. It refuses
  if the cell's pallet changed since you looked.
- **Shuttle** (all roles): identifier, status and battery from the database.
- **Dashboard** (auditor, admin): occupied/free/occupancy %, 7-day stacked chart and
  table with the definition, pallets in stock (search, sort, details), recent movements.
- **Users** (admin): create, change role, reset password, remove/restore access. You
  can't lock yourself out, and the last active admin can't be removed.
- Works from 360 px phones to desktop.

## Built with

React 19.3, React Router 7.18, MUI 7.3 (+ icons, Emotion 11), Recharts 3.11, Vite 7.3,
TypeScript 5.9, Playwright 1.65. Back end: Django 5.2 LTS, Django REST Framework 3.18,
django-cors-headers, dj-database-url, WhiteNoise, gunicorn, psycopg 3, python-dotenv.
All are open-source libraries used as dependencies (exact versions in `package.json` /
`requirements.txt`). No templates or starter kits. The application code was written for
this assessment with AI assistance, see [AI_USAGE.md](AI_USAGE.md).

## Supported runtimes

| | Version |
| --- | --- |
| Node.js | `^20.19.0 \|\| >=22.12.0` (Vite 7's requirement). Developed and tested on **22** (`.nvmrc`) |
| npm | 10+ |
| Python (API) | **3.12** (tested 3.12.10) |
| Browser for tests | Chromium, installed by Playwright |

Tested on Windows 11. The macOS/Linux commands below are the standard equivalents.

## Run it locally

You need three terminals: API, UI, tests. Use any throwaway passwords you like (12+
characters, no spaces). The values below are local placeholders, not the hosted passwords.

### 1. API (terminal 1)

macOS / Linux (bash or zsh):

```bash
git clone https://github.com/karma2912/warehouse-api.git
cd warehouse-api
python3.12 -m venv .venv          # or: python3 -m venv .venv  (must be 3.12)
source .venv/bin/activate
pip install -r requirements.txt

export SQLITE_PATH=./db.sqlite3
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173
export EVAL_ADMIN_USERNAME=demo_admin            EVAL_ADMIN_PASSWORD=local-admin-pass-1
export EVAL_AUDITOR_USERNAME=demo_auditor        EVAL_AUDITOR_PASSWORD=local-auditor-pass-2
export EVAL_TECHNICIAN_USERNAME=demo_technician  EVAL_TECHNICIAN_PASSWORD=local-tech-pass-3

python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

Windows (PowerShell):

```powershell
git clone https://github.com/karma2912/warehouse-api.git
cd warehouse-api
python -m venv .venv               # python --version must be 3.12
.venv\Scripts\Activate.ps1         # if blocked: Set-ExecutionPolicy -Scope Process Bypass
pip install -r requirements.txt

$env:SQLITE_PATH = ".\db.sqlite3"
$env:CORS_ALLOWED_ORIGINS = "http://127.0.0.1:5173"
$env:EVAL_ADMIN_USERNAME = "demo_admin";           $env:EVAL_ADMIN_PASSWORD = "local-admin-pass-1"
$env:EVAL_AUDITOR_USERNAME = "demo_auditor";       $env:EVAL_AUDITOR_PASSWORD = "local-auditor-pass-2"
$env:EVAL_TECHNICIAN_USERNAME = "demo_technician"; $env:EVAL_TECHNICIAN_PASSWORD = "local-tech-pass-3"

python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

Check: http://127.0.0.1:8000/health/ → `{"status": "ok"}`. More on the API's variables,
`seed_demo` / `reset_demo` and its own tests:
[API README](https://github.com/karma2912/warehouse-api#readme).

### 2. UI (terminal 2)

```bash
git clone https://github.com/karma2912/warehouse-ui.git
cd warehouse-ui
npm install
npm start                          # http://127.0.0.1:5173
```

The API URL defaults to `http://127.0.0.1:8000`. To point elsewhere, set
`VITE_API_BASE_URL` before `npm start`: `export VITE_API_BASE_URL=http://127.0.0.1:8000`
(bash) or `$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"` (PowerShell). The host
and port come from `HOST` / `PORT`. If the port is taken, the server fails instead of
moving to another one.

Open http://127.0.0.1:5173 and log in as `demo_admin` / `demo_auditor` /
`demo_technician` with the passwords you chose.

### 3. Tests (terminal 3, API and UI running)

macOS / Linux:

```bash
cd warehouse-ui
npm run test:install               # once: Playwright's Chromium (Linux: npx playwright install --with-deps chromium)
export UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000
export EVAL_ADMIN_USERNAME=demo_admin            EVAL_ADMIN_PASSWORD=local-admin-pass-1
export EVAL_AUDITOR_USERNAME=demo_auditor        EVAL_AUDITOR_PASSWORD=local-auditor-pass-2
export EVAL_TECHNICIAN_USERNAME=demo_technician  EVAL_TECHNICIAN_PASSWORD=local-tech-pass-3
npm test
```

Windows (PowerShell):

```powershell
cd warehouse-ui
npm run test:install
$env:UI_BASE_URL = "http://127.0.0.1:5173"; $env:API_BASE_URL = "http://127.0.0.1:8000"
$env:EVAL_ADMIN_USERNAME = "demo_admin";           $env:EVAL_ADMIN_PASSWORD = "local-admin-pass-1"
$env:EVAL_AUDITOR_USERNAME = "demo_auditor";       $env:EVAL_AUDITOR_PASSWORD = "local-auditor-pass-2"
$env:EVAL_TECHNICIAN_USERNAME = "demo_technician"; $env:EVAL_TECHNICIAN_PASSWORD = "local-tech-pass-3"
npm test
```

The `EVAL_*` values must be the ones `seed_demo` ran with. Instead of exporting them you
can copy [`.env.e2e.example`](.env.e2e.example) to `.env.e2e` (git-ignored). Real
environment variables win over that file.

API unit tests (52), from `warehouse-api` with the virtualenv active:
`python manage.py test`. They use a temporary in-memory database and need no variables.

## Environment variables (UI)

| Variable | Used by | Default | Purpose |
| --- | --- | --- | --- |
| `HOST` | `npm start` / `vite preview` | `127.0.0.1` | dev server host |
| `PORT` | `npm start` / `vite preview` | `5173` | dev server port (strict) |
| `VITE_API_BASE_URL` | app | – | API base URL. First one set wins: `VITE_API_BASE_URL`, `API_BASE_URL`, `REACT_APP_API_BASE_URL`, else `http://127.0.0.1:8000`. Trailing `/` is stripped. Read at dev-server start / **build time** |
| `API_BASE_URL` | app, tests | – | as above. Tests prefer this one |
| `REACT_APP_API_BASE_URL` | app, tests | – | as above (accepted because the evaluator supplies it) |
| `UI_BASE_URL` (or `BASE_URL`) | tests | `http://127.0.0.1:5173` | UI under test |
| `EVAL_ADMIN_USERNAME` / `EVAL_ADMIN_PASSWORD` | tests | – **required** | demo admin |
| `EVAL_AUDITOR_USERNAME` / `EVAL_AUDITOR_PASSWORD` | tests | – **required** | demo auditor |
| `EVAL_TECHNICIAN_USERNAME` / `EVAL_TECHNICIAN_PASSWORD` | tests | – **required** | demo technician |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | tests | `test-results/results.json` | full JSON report |

Placeholders: [`.env.example`](.env.example) (app) and [`.env.e2e.example`](.env.e2e.example)
(tests). The API's variables (`SQLITE_PATH`, `DATABASE_URL`, `SECRET_KEY`,
`CORS_ALLOWED_ORIGINS`, …) are listed in the
[API README](https://github.com/karma2912/warehouse-api#environment-variables).

## Seed and reset (API)

- `python manage.py seed_demo` creates or updates the three demo accounts from `EVAL_*`
  and adds reproducible 7-day sample history (pallets `PLT-DEMO-…`). It is safe to
  repeat: no duplicates, never deletes anything, never touches real pallets. The API's
  `evaluation.json` runs it as the setup command.
- `python manage.py reset_demo --yes-really-reset` is **destructive**. It deletes only
  `PLT-DEMO-*` pallets and their movements, then re-seeds. It refuses a hosted database
  (`DATABASE_URL`) unless `--allow-hosted-database` is also given.

How the history values are defined: [DESIGN.md § 8](DESIGN.md#8-occupancy-history-dashboard-chart).

## End-to-end tests (Playwright)

The suite lives in [`e2e/`](e2e). It drives the **running** UI in Chromium and also calls
the **running** API directly, to prepare data and to check the backend after each UI
action. Playwright never starts a server (there is no `webServer` config).

- **Command:** `npm test` (= `playwright test`). Non-interactive, exit code 0/1.
- **Reporters:** `list` (console), full `json` (`PLAYWRIGHT_JSON_OUTPUT_FILE`) and `html`
  (`playwright-report/`, `npm run test:report`).
- **Settings:** Chromium only, one worker, **no retries** (a flaky test shows up as a
  failure), 60 s per test, 10 s per assertion. A trace and screenshot are kept for failed
  tests in `test-results/` (git-ignored). Traces record typed values, including
  passwords, so don't share them.
- **Global setup** fails fast with one clear message if an `EVAL_*` variable is missing,
  if `/health/` or the UI is unreachable, or if a demo account can't log in with its
  expected role. It also sweeps leftovers from an earlier run that was killed mid-test.

### What is covered

26 tests in 9 specs:

| Spec | What it proves | Roles |
| --- | --- | --- |
| `auth` | each role sees exactly its navigation and role chip; wrong password → clear error, no session; deep link → login → back to the page; logout revokes the token on the API and protected pages redirect | all three |
| `map-operations` | load via the dialog → toast, cell occupied with the number, details panel values; API confirms the stored pallet. Unload via panel + confirm → cell free; API shows `unloaded` and load + unload movements. All 25 cells match the API; legend; A1 is a non-clickable transfer point | technician |
| `validation-and-conflicts` | client validation blocks bad input and sends no request. **Another session takes the cell just before submit** → server 409 shown as a friendly message in the dialog, map refreshed, no second pallet (API check). Same case once the screen already knows → client blocks it. **Another session swaps the pallet while the unload confirm is open** → 409 `pallet_mismatch` explained, map refreshed, the other pallet untouched. Duplicate in-stock pallet number → clear message, nothing created | technician (+ admin as "other session") |
| `permissions` | auditor: no Load/Unload/"Load here", `/users` → 403 page; API 403 for auditor load/unload/users. Technician: `/dashboard`, `/users` → 403 page; API 403. No token → API 401 | auditor, technician |
| `live-sync` | two browser contexts: a technician's load and unload appear on an auditor's open map **within 5 s** | technician, auditor |
| `dashboard` | summary cards = `/api/dashboard/` = map counts; 7 history rows equal the API (today = live); chart and definition shown; a pallet loaded during the test appears in stock (searchable, details without actions) and in recent movements | auditor |
| `user-admin` | create a technician → they log in elsewhere → remove access ends their open session and blocks login → restore → reset password ends the session, old password fails, new one works → access removed again; own row's role/access actions disabled with explanation, API 409 | admin (+ created user) |
| `mobile` | 375 px: no horizontal scroll, all cells inside the screen and ≥ 44 px, tap opens a full-width bottom sheet; navigation via the menu drawer | technician, auditor |
| `shuttle` | identifier, status and battery equal `/api/shuttle/` | all three |

**Data and repeatability.** Tests never assume which cells are free: they ask the API.
Each test creates its own uniquely named data: pallets `E2E-<time>-<random>` (never the
reserved `PLT-DEMO-`) and users `e2e_…`. Created data is registered with a cleanup
fixture that runs in teardown, also when a test fails. It unloads the test's pallets by
id, so nobody else's pallet is touched, and removes access for its users (users are
never deleted). The suite passes on a fresh database and when run again on the same one.

**The conflict test.** It holds the map's next poll with `page.route` while the other
session loads. This reproduces the stale-screen window that polling always has, so the
test hits the server's 409 deterministically instead of racing the 3 s poll.

### Latest results

See [`e2e/results/README.md`](e2e/results/README.md) for the environment, the exact
commands, per-spec counts and known gaps. The full JSON report is
[`e2e/results/latest-results.json`](e2e/results/latest-results.json).

**26 passed, 0 failed, 0 skipped** in two consecutive evaluator-style runs from fresh
clones: the first on a fresh database, the second without reseeding.

### UI `evaluation.json`

None. The UI needs no extra environment or setup: the evaluator's `HOST`, `PORT` and API
URL variables are read directly. The API repository's `evaluation.json` sets the API
environment (allowed hosts, CORS for the UI origin, `DEBUG=false`), runs `seed_demo` and
uses `/health/` as the readiness path.

## Deployment

| Part | Provider (free tier) | Notes |
| --- | --- | --- |
| UI | Vercel | Vite project, build `npm run build` (typecheck + build), output `dist/`. `vercel.json` rewrites all paths to `index.html` so deep links like `/dashboard` work. **`VITE_API_BASE_URL` must be set in the Vercel project before building** (it is baked into the bundle; changing it needs a redeploy) |
| API | Render web service | build `./build.sh` (install, collectstatic, migrate, `seed_demo`), start `gunicorn config.wsgi --bind 0.0.0.0:$PORT`, health check `/health/`. `SECRET_KEY`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS` and the six `EVAL_*` values are set only in the Render dashboard |
| Database | Neon Postgres | durable, so nothing depends on Render's ephemeral disk |

Details: [API README → Deployment](https://github.com/karma2912/warehouse-api#deployment-render--neon).
Each Render deploy re-runs `seed_demo`, which tops up the sample history for new days.

## Known limitations

- **Cold start:** the hosted API is on Render's free tier and sleeps after ~15 min idle.
  The first request then takes roughly 30–60 s. Neon's free database also suspends when
  idle, so the first query after that is slightly slower. The login page warns about it
  and retries.
- **Polling, not push:** the map refreshes every 3 s (dashboard and shuttle every 10 s,
  paused while the tab is hidden). Another session's change takes up to ~3–4 s to show,
  and each open map makes one request every 3 s.
- **One shuttle, read-only:** `SH-01` status and battery are stored values. Operations
  don't change them, and there is no simulation or hardware link (not required by the brief).
- **Hosted sample history** grows only when the API is redeployed (no free cron). Without
  a redeploy, later days simply show the real occupancy carried forward, which is still
  correct because values come from real timestamps.
- **No login rate limiting.** Session tokens live in `localStorage`, so an XSS bug could
  read them. Tokens expire after 7 days.
- No moving a pallet between cells or editing a pallet. Users and pallets are never
  deleted (access removal and unload keep history).
- Each E2E run leaves history behind by design: unloaded `E2E-…` pallets and one `e2e_…`
  user with access removed. The suite runs serially (one worker).
- The API URL is fixed at build time on Vercel. The main JS chunk is ~614 kB
  (~193 kB gzipped). The dashboard's chart library is split out.
- Setup was tested on Windows only. macOS/Linux commands are given but were not executed.
