# Recorded E2E results

`latest-results.json` is the full Playwright JSON report (every test, not only
failures) of the **second** of two evaluator-style runs described below.

## Run

| | |
| --- | --- |
| Date | 2026-11-29 (≈13:20 IST; the report's `startTime` is UTC) |
| UI commit tested | `4f5ef42dca9a5fdfeee4795064e7f9983eff9b90` ("Final docs and stale-unload conflict test") |
| API commit tested | `c55ef650c6cbfdd364159d97100b1a9b82d64430` ("Docs pass: per-OS setup, CORS, links, limitations") |
| OS | Windows 11 Home 10.0.26300, Windows PowerShell 5.1 |
| Node.js / npm / Python | v22.23.5 / 10.9.9 / 3.12.10 |
| Playwright / Chromium | 1.65.1 / bundled Chromium (`npm run test:install`) |

How it was run, following **only the README** ("Run it locally", Windows PowerShell):

1. Fresh `git clone` of both repositories from GitHub into an empty temp folder (no
   `.env`, no database, no `node_modules`, no Vite cache).
2. API: `python -m venv .venv`, activate, `pip install -r requirements.txt`;
   `SQLITE_PATH=.\db.sqlite3`, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173` and six
   throwaway `EVAL_*` values; no `SECRET_KEY`, no `DATABASE_URL`, no `DEBUG`;
   `migrate --noinput`, `seed_demo` (run twice: the second run created nothing),
   `python manage.py test` (**52 tests, OK**), `runserver 127.0.0.1:8000 --noreload`.
3. UI: `npm install`, `npm start` (default `127.0.0.1:5173`, default API URL).
4. Tests: `npm run test:install`, then `UI_BASE_URL`, `API_BASE_URL`, the same six
   `EVAL_*` values and `PLAYWRIGHT_JSON_OUTPUT_FILE`, then `npm test`.
5. The same command again **without reseeding** (repeatability), then the servers were
   stopped by port and the temp folder deleted.

## Outcome

| Run | Passed | Failed | Skipped | Flaky | Duration | Exit code |
| --- | --- | --- | --- | --- | --- | --- |
| 1 (fresh database) | 26 | 0 | 0 | 0 | 86.2 s | 0 |
| 2 (same database, data left by run 1) | 26 | 0 | 0 | 0 | 86.2 s | 0 |

Per spec (run 2; run 1 identical):

| Spec | Tests | Passed |
| --- | --- | --- |
| auth.spec.ts | 6 | 6 |
| dashboard.spec.ts | 2 | 2 |
| live-sync.spec.ts | 1 | 1 |
| map-operations.spec.ts | 2 | 2 |
| mobile.spec.ts | 2 | 2 |
| permissions.spec.ts | 3 | 3 |
| shuttle.spec.ts | 3 | 3 |
| user-admin.spec.ts | 2 | 2 |
| validation-and-conflicts.spec.ts | 5 | 5 |

After both runs the API showed 20 suite pallets, **0 in stock** (all unloaded by the
per-test cleanup), occupancy back to the seeded 13/24, and the two created `e2e_…`
users with access removed. The global setup's leftover sweep reported "0 pallet(s)
unloaded, 0 user(s) deactivated" in both runs. The API log had no 5xx responses.

Other checks done with this setup:

- Running `npm test` with all `EVAL_*` variables unset fails immediately:
  `Missing environment variable(s): EVAL_ADMIN_USERNAME, …`, exit code 1.
- The settings accept the `evaluation.json` CORS value (`{ui_url}` plus both loopback
  spellings on `{ui_port}`, including a trailing `/`). `manage.py check` reports no issues.
- Both JSON reports and the server logs were scanned: none of the `EVAL_*` passwords,
  no 40-character tokens.
- The suite can fail. Deliberate app breaks, each reverted afterwards, were all caught.
  Map polling at 8 s failed live-sync's 5 s check. Auditors given stock rights in the UI
  failed the permissions test. Dropping the client's "quantity ≥ 1" check failed the
  validation test. Dropping `pallet_id` from the unload request failed the stale-unload
  test (200 instead of 409).

The only edit made to the committed report: absolute paths of the temp checkout were
replaced with `<ui-checkout>` / `<eval-dir>` (they contained the local user name).

## Known gaps

- Not covered end to end. A role change through the Change-role dialog was checked
  manually and by the API tests. (The stale-screen **unload**, 409 `pallet_mismatch`, is
  now covered by `validation-and-conflicts`.)
  Token expiry after 7 days is covered by the API tests only. Logout spreading to other
  tabs and the "Reconnecting…" banner were checked manually only.
- Exact colours are not asserted. The tests check state via `data-state` plus the
  visible text and accessible names.
- The suite is serial (`workers: 1`) by design: it shares one API and the demo accounts.
- Timing: the 5 s live-sync check depends on the machine. It took about 3 s here. With
  `retries: 0` a slow machine shows up as a failure rather than being hidden.
- The suite runs against local servers only. The hosted deployment is checked by hand.
- Each run leaves history behind, by design: unloaded `E2E-…` pallets and their
  movements, plus one `e2e_…` user with access removed per run. Users and history are never
  deleted.
