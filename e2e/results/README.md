# Recorded E2E results

`latest-results.json` is the full Playwright JSON report (every test, not only
failures) of the **second** of two evaluator-style runs described below.

## Run

| | |
| --- | --- |
| Date | 2026-11-28 (04:28 IST; the report's `startTime` is UTC) |
| UI commit tested | `5e2ed6742823cfb948a95e00c3469ff7a344beca` ("E2E tests") |
| API commit | `93777e8f56d950da2222bed10707c4a87fce36a4` |
| OS | Windows 11 Home 10.0.26300 |
| Node.js / Python | v22.23.5 / 3.12.10 |
| Playwright / Chromium | 1.65.1 / 159.0.8154.6 (`npm run test:install`) |

How it was run, as the evaluator would:

1. Fresh `git clone` of both repositories into an empty temp folder (no `.env`, no
   database, no `node_modules`, no Vite cache).
2. API: new virtualenv, `pip install -r requirements.txt`; environment = the API's
   `evaluation.json` values (`DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5199`,
   `DEBUG=false`) + a new `SQLITE_PATH` + six throwaway `EVAL_*` values, no `SECRET_KEY`,
   no `DATABASE_URL`; `migrate --noinput`, `seed_demo`,
   `runserver 127.0.0.1:8125 --noreload`.
3. UI: `npm ci`; `HOST=127.0.0.1 PORT=5199`, `API_BASE_URL`, `VITE_API_BASE_URL` and
   `REACT_APP_API_BASE_URL` = `http://127.0.0.1:8125`; `npm start`.
4. Tests:

   ```bash
   npm run test:install
   UI_BASE_URL=http://127.0.0.1:5199 BASE_URL=http://127.0.0.1:5199 \
   API_BASE_URL=http://127.0.0.1:8125 \
   EVAL_ADMIN_USERNAME=demo_admin EVAL_ADMIN_PASSWORD=... \
   EVAL_AUDITOR_USERNAME=demo_auditor EVAL_AUDITOR_PASSWORD=... \
   EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD=... \
   PLAYWRIGHT_JSON_OUTPUT_FILE=<path>/results.json \
   npm test
   ```

5. The same command again **without reseeding** (repeatability), then the servers were
   stopped by port and the temp database deleted.

## Outcome

| Run | Passed | Failed | Skipped | Flaky | Duration | Exit code |
| --- | --- | --- | --- | --- | --- | --- |
| 1 (fresh database) | 25 | 0 | 0 | 0 | 86.7 s | 0 |
| 2 (same database, data left by run 1) | 25 | 0 | 0 | 0 | 86.2 s | 0 |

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
| validation-and-conflicts.spec.ts | 4 | 4 |

Between the runs the API showed 0 suite pallets in stock (8 created, all unloaded),
occupancy back to the seeded 10/24, and the one created user with access removed. The
global setup's leftover sweep reported "0 pallet(s) unloaded, 0 user(s) deactivated"
in run 2, so the per-test cleanup did its job. The API log had no 5xx responses.

Other checks done with this setup:

- Running with `EVAL_AUDITOR_PASSWORD` and `EVAL_TECHNICIAN_USERNAME` unset fails
  immediately: `Missing environment variable(s): EVAL_AUDITOR_PASSWORD,
  EVAL_TECHNICIAN_USERNAME.`, exit code 1.
- Both JSON reports and console logs were scanned: none of the `EVAL_*` passwords, no
  generated test-user passwords, no 40-character tokens.
- The suite can fail. Three deliberate app breaks, each reverted afterwards, were each
  caught. Map polling at 8 s made live-sync fail its 5 s check. Giving auditors stock
  rights in the UI made the permissions test fail. Dropping the client's "quantity ≥ 1"
  check made the validation test fail, because the API's message showed instead.

The only edit made to the committed report: absolute paths of the temp checkout were
replaced with `<ui-checkout>` / `<eval-dir>` (they contained the local user name).

## Known gaps

- Not covered end to end. A stale-screen **unload** (409 `pallet_mismatch`) and a role
  change through the Change-role dialog were checked manually and by the API tests.
  Token expiry after 7 days is covered by the API tests only. Logout spreading to other
  tabs and the "Reconnecting…" banner were checked manually only.
- Exact colours are not asserted. The tests check state via `data-state` plus the
  visible text and accessible names.
- The suite is serial (`workers: 1`) by design: it shares one API and the demo accounts.
- Timing: the 5 s live-sync check depends on the machine. It took about 3 s here. With
  `retries: 0` a slow machine shows up as a failure rather than being hidden.
- The suite runs against local servers only. The hosted deployment is checked by hand.
- Each run leaves history behind, by design: unloaded `E2E-…` pallets and their
  movements, plus one `e2e_…` user with access removed. Users and history are never
  deleted.
