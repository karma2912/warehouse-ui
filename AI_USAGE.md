# AI usage

## Tools

- **Claude Code** (Anthropic's terminal coding agent, Claude models), run locally on
  Windows against both repositories. It is the only AI tool I used.
- No other code generators, templates or starter kits. The Vite project was written by
  hand rather than with `npm create vite`. Open-source libraries are listed in the
  [README](README.md#built-with).

## What it was used for

AI assistance was used throughout, for most of the typing:

| Task | How |
| --- | --- |
| Planning | I turned the brief into phased instructions (API → UI → dashboard/users → Playwright → docs), each with requirements and constraints (roles, conflict rules, env names, "never write secrets"). Claude proposed designs and kept a running decision log (`NOTES.md`, not committed) with a one-line reason per decision. |
| Implementation | Claude wrote the Django/DRF API, the React UI, the seed/reset commands, the deploy configuration (`build.sh`, `vercel.json`, `evaluation.json`) and the Playwright suite. |
| Tests | Claude wrote the 52 API tests and the 26 Playwright tests, to my instructions on what must be covered (role matrix, conflicts, history boundaries, access removal, repeatability). |
| Verification | Claude ran the test suites, evaluator-style fresh-clone runs, headless-browser checks at phone and desktop sizes, and secret scans, and reported results. |
| Documentation | Drafts of the READMEs, `DESIGN.md` and this file, which I checked against the code and the decision log. |

## How I checked the output

- **Read the decisions, not just the code.** After each phase I went through the diff
  and the decision log, and pushed back where a choice didn't fit the brief or I
  couldn't explain it. The design described in `DESIGN.md` is the one I can defend in
  an interview.
- **Automated tests:** `python manage.py test` (52 tests) and the Playwright suite
  (26 tests), both run many times during development.
- **Evaluator simulation:** fresh `git clone` of both repositories into an empty folder,
  a new virtualenv, `npm ci`, a new SQLite file, only the `evaluation.json` environment
  plus throwaway `EVAL_*` values, then the suite twice (fresh database, then without
  reseeding). Results are recorded in [`e2e/results/`](e2e/results/README.md).
- **Tests that can fail.** Deliberate breaks were made in the app to confirm that the
  right test fails, then reverted: map polling slowed to 8 s (live-sync failed), auditors given stock
  rights in the UI (permissions failed), the client's quantity ≥ 1 check removed
  (validation failed), and the unload request's `pallet_id` dropped (the stale-unload
  test failed with 200 instead of 409).
- **Manual checks** in a headless browser for things the suite doesn't cover end to end:
  the reconnecting banner with the API stopped, logout spreading to another tab, and
  cold-start behaviour on login.
- **Real concurrency:** 10 parallel threads loading into one cell on a running server →
  exactly one 201, nine 409s, no 500s.
- **Secret hygiene:** demo passwords only ever came from `EVAL_*` environment variables.
  Before each push the git history, JSON reports and logs were scanned for passwords,
  tokens and database files.

## Concrete corrections

These are things that were wrong or risky in a first version and got fixed, found in
review, by tests, or by checking the running app:

1. **One token per user → multi-token sessions.** The first version used DRF's built-in
   token, which is one per user. Reviewers sharing `demo_admin`, or parallel test
   browsers, would have logged each other out on every logout. It was replaced with an
   own `AuthToken` model: many tokens per user, only a SHA-256 hash stored, 7-day expiry,
   logout ending only the current session.
2. **Last-admin rule unreachable (found by tests).** `update_user_access` checked "you
   can't change yourself" before "last active admin", so the last-admin error could
   never be returned. It also locked rows in an order that could deadlock two admins
   demoting each other on Postgres. Fixed: all active-admin rows are locked first, in id
   order, and the last-admin rule is checked first.
3. **Seed history generator (found by a test).** The first rule appended sample events
   after the latest movement of *any* kind. A single real load today (e.g. a Playwright
   run) then left `reset_demo` no room to rebuild history. Replaced by a per-cell rule:
   a cell is unavailable to sample data if a real pallet uses it, so sample and real
   data never overlap.
4. **Unsafe command caught before running.** A draft verification script stopped the
   test server with `taskkill /IM python.exe`, which would have killed every Python
   process on the machine. It was removed before running. Servers are stopped by the PID
   that owns the port.
5. **Lost "session expired" message.** After a revoked token the app redirected to
   /login without the message, because two redirects raced (React Router 7 runs
   navigations as transitions). Fixed by making `RequireAuth` the only place that
   redirects.
6. **Endless spinner.** The details panel fetched history for the *selected* pallet id.
   After "Load here" on a free cell that id was null. Fixed by fetching the pallet that
   is actually displayed.
7. **Phone layout overflow,** found from a 375 px screenshot. Pallet numbers and the A1
   label were cut off. Fixed with tighter spacing and a one-word A1 label on phones.
8. **A deviation I accepted.** I had asked for a dev `SECRET_KEY` fallback "only when
   DEBUG". Claude pointed out that the evaluator runs `migrate` with `DEBUG=false` and no
   secret, which would crash. The rule became "fallback only when there is no
   `DATABASE_URL`" (local SQLite). Hosted deployments must set the key.
9. **Library versions.** npm's newest majors (MUI 9, React Router 8, Vite 8,
   TypeScript 7) were newer than Claude knew reliably. I chose the latest of the
   well-known majors, pinned exactly, so the code uses APIs I can explain.
10. **Final audit additions.** The local CORS setting in `evaluation.json` now accepts
    both `127.0.0.1` and `localhost` for the UI port, and an end-to-end test for the
    stale-unload 409 (previously checked only by hand and by API tests) was added.

## Remaining uncertainty

- Setup was executed on **Windows only** (Python 3.12.10, Node 22). The macOS/Linux
  commands in the READMEs are the standard equivalents but were not run on those systems.
- Concurrency on **Postgres** relies on row locks plus the partial unique indexes. It is
  covered by API tests (including a forced race) and by reasoning. The multi-thread load
  test was run on SQLite only.
- The **hosted** demo is checked by hand, not by the Playwright suite. Free-tier sleep
  means the first request after idle can take 30–60 s.
- All code was AI-written and reviewed by me. I have tried to understand every part, but
  reviewing is not the same as writing each line, and subtle issues may remain in parts
  that no test exercises.
