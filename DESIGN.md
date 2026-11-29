# Design

How I read the brief, what I built, and why. Setup and test commands are in
[README.md](README.md). Endpoint details are in the
[API README](https://github.com/karma2912/warehouse-api#endpoints).

## 1. Interpretation of the brief

- **Floor.** 25 fixed locations A1–E5. A1 is the transfer point and never stores a pallet.
  The other 24 storage locations hold at most one pallet each.
- **Load** = palletise at A1, then move to a free storage location, as one immediate
  operation. **Unload** = move the pallet back to A1, where it leaves stock straight away.
  There is no separate "clear A1" step and no in-transit state.
- **Pallets are never deleted.** An unloaded pallet keeps its row (`status=unloaded`,
  `location=null`, `unloaded_at/by`), so its history stays visible and the occupancy
  history can be computed from timestamps. A pallet number or barcode may be reused once
  the earlier pallet has left stock. It must be unique only among pallets in stock.
- **Users are never deleted.** "Remove access" sets `is_active=false` and ends their
  sessions. An admin can restore access later. Their past movements stay attributed.
- **Roles** (one per user): admin = everything; auditor = read-only plus dashboard;
  technician = load/unload. Everyone can see the map, pallet details and the shuttle.
  Admins may also assign the admin role, so a second admin can be created without the
  shell. Safety rules (below) stop the last admin from being lost.
- **Shuttle.** One shuttle `SH-01`, read-only, with values stored in the database. The
  brief says status editing and simulation are not required, so operations don't change it.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React 19 + MUI 7 SPA<br/>(Vite, React Router 7, Recharts)"]
  end
  subgraph API["Django 5.2 + DRF (warehouse-api)"]
    V["views.py<br/>parse → call service → serialize"]
    P["permissions.py<br/>role checks per view"]
    A["authentication.py<br/>hashed multi-token auth"]
    S["services.py<br/>load/unload, history, user access"]
  end
  DB[("SQLite (local, SQLITE_PATH)<br/>Neon Postgres (hosted)")]
  UI -- "JSON over HTTPS<br/>Authorization: Token …<br/>polling 3 s / 10 s" --> V
  V --> A
  V --> P
  V --> S
  S --> DB
  PW["Playwright suite (e2e/)"] -- drives --> UI
  PW -- "prepares data and checks the backend" --> V
```

Hosted: UI on **Vercel** (static build, SPA rewrite), API on **Render** (gunicorn, free
web service), database on **Neon** (free Postgres). Local evaluation uses SQLite and
`runserver`. Both sides read their configuration from environment variables only.

**Backend layout.** One Django app `warehouse/`. Views are thin. All business rules live in
`services.py`, so they can be tested without HTTP and the seed command can reuse them.
Errors always come back as `{detail, code, errors?}`. `code` is a machine-readable
string (`location_occupied`, `pallet_mismatch`, …) that the UI uses to choose its message.

**Frontend layout.** `src/api` (fetch client, typed endpoints, `ApiError`), `src/auth`
(session context, route guards, role lists), `src/features/{map,dashboard,shuttle,users}`,
and `src/hooks/usePolling` (one polling implementation for every page). The role lists in
`auth/roles.ts` drive both navigation and route guards, and mirror the API permission
classes. The UI only hides what a role can't do. The API is the actual guard.

## 3. Data model

```mermaid
erDiagram
  User ||--o{ AuthToken : "has sessions"
  User ||--o{ Movement : performs
  Location ||--o| Pallet : "holds (in stock)"
  Pallet ||--|{ Movement : "load / unload"
  Location ||--o{ Movement : "where"
  User {
    string username "case-insensitive unique"
    string role "admin | auditor | technician"
    bool is_active "false = access removed"
  }
  AuthToken {
    string key_hash "SHA-256 of the token, unique"
    datetime created_at "expires after 7 days"
  }
  Location {
    string code "A1..E5"
    bool is_transfer_point "only A1"
  }
  Pallet {
    string pallet_number
    string barcode
    string product_name
    int quantity "1..100000"
    string status "in_stock | unloaded"
    datetime loaded_at
    datetime unloaded_at
  }
  Movement {
    string type "load | unload"
    datetime created_at
  }
  Shuttle {
    string identifier "SH-01"
    string status "idle | busy | charging | offline"
    int battery_percent "0..100"
  }
```

Rules the database itself enforces, on both SQLite and Postgres:

- **Partial unique indexes** `WHERE status='in_stock'` on `location`, `pallet_number` and
  `barcode`. A cell can't hold two pallets, and the same number or barcode can't be in
  stock twice, even if application code has a bug or a race.
- `pallet_status_consistent` check: in stock ⇔ has a location and no `unloaded_at`.
  Inconsistent rows can't be stored.
- Grid check constraints (column A–E, row 1–5), quantity > 0, battery 0–100.
- `PROTECT` foreign keys from pallets and movements to users and locations, so history
  can't be orphaned.

The 25 locations and the shuttle are created by a data migration, so every fresh
database has them before any seed runs.

## 4. Authentication and sessions

- `POST /api/auth/login/` returns a random 40-hex token (`secrets.token_hex(20)`) **once**.
  The database stores only its **SHA-256 hash**, so a database leak doesn't hand out live
  sessions. A plain fast hash is enough here because the tokens are long random values,
  not guessable passwords, and the lookup must be a single indexed query on every request.
- **Many tokens per user.** Every login is its own session. Reviewers sharing
  `demo_admin`, or parallel test contexts, don't log each other out. (The first version
  used DRF's one-token-per-user model. I replaced it for exactly that reason.)
- **7-day lifetime.** Expired tokens get 401 `token_expired`. A user's expired tokens are
  deleted at their next login, so tokens don't pile up.
- **Revocation.** Logout deletes only the token used. Removing access or setting a new
  password deletes **all** of that user's tokens, so their open sessions end on the next
  request (the map polls every 3 s). An inactive user can't log in (403
  `account_disabled`, shown only after a correct password, so status doesn't leak to
  guessers) and can't use an old token.
- Wrong credentials give **400**, not 401. In the UI, a 401 always means "your session
  ended", which clears the session and redirects to /login with a reason. Only one place
  (`RequireAuth`) redirects, which fixed a race that lost the message.
- Token in `localStorage`, sent as `Authorization: Token …`. No cookies, so no CSRF and no
  cross-site cookie problems between the Vercel and Render origins. The trade-off is that
  an XSS bug could read the token (see limitations).
- Roles are re-read from the database on every request, so a role change applies at once.

## 5. Permissions

| Area | Admin | Auditor | Technician | API guard |
| --- | --- | --- | --- | --- |
| Map, pallet details, movements, shuttle | ✓ | ✓ | ✓ | `IsActiveUser` (default) |
| Load / unload | ✓ | – (403) | ✓ | `CanOperateStock` |
| Dashboard | ✓ | ✓ | – (403) | `CanViewDashboard` |
| User administration | ✓ | – (403) | – (403) | `IsAdmin` |

No token or an invalid token → 401. A valid token with the wrong role → 403. The UI
shows a friendly 403 page for a forbidden route, rather than redirecting, so a user
who follows a link understands why. The API test suite checks this matrix endpoint by
endpoint. The Playwright suite checks both the hidden UI and the API's 403.

**Admin safety rules** (in one transaction that locks all active-admin rows in id order):

- An admin can't demote or deactivate themselves (409 `cannot_change_own_access`).
- The last active admin can't be demoted or deactivated (409 `last_active_admin`).
- Taking the locks in a fixed order means two admins demoting each other at the same
  moment are serialised and can't deadlock.

## 6. Load and unload: validation and concurrency

**Validation** (API serializer, mirrored in `loadValidation.ts` for instant feedback):
all fields required and trimmed; pallet number ≤ 50 and barcode ≤ 64 characters, no
whitespace; product ≤ 200; quantity a real JSON integer 1–100 000 (strings, floats and
booleans are rejected); destination must be a known storage location (A1 → 409). The
prefix `PLT-DEMO-` is reserved for seed data, so `reset_demo` can never delete a real
pallet. Matching is exact and case-sensitive, because barcodes are machine-read strings.

**Concurrency**, so that two users loading the same slot can't both succeed:

1. Each operation runs in `transaction.atomic()`.
2. **Postgres (hosted):** `select_for_update()` locks the location row (and the pallet on
   unload). The second request waits, then sees the cell occupied.
3. **SQLite (local):** `select_for_update` does nothing there, so the connection uses
   `transaction_mode="IMMEDIATE"`. Every atomic block takes the write lock at its start,
   which serialises writers. `timeout=20` makes them wait instead of failing with
   "database is locked".
4. **Final guard:** the partial unique indexes. If a race slips past the checks (e.g. the
   same pallet number into two *different* cells at once on Postgres), the insert raises
   `IntegrityError`. The service then re-runs its checks and returns the precise 409
   instead of a 500. An API test forces this path by mocking the pre-check.
5. Checked by hand: 10 threads loading into one cell → one 201 and nine 409
   `location_occupied`, no 500s.

**409 mapping and UX.**

| Code | When | UI behaviour |
| --- | --- | --- |
| `location_occupied` | cell taken by someone else | message "Location C4 is already occupied. Someone else may have just used it… choose another one", dialog stays open with the input kept, map refreshed, option shown as "C4 (no longer free)" |
| `duplicate_pallet_number` / `duplicate_barcode` | same number or barcode already in stock | message at the top plus on the field |
| `transfer_point_not_allowed` | A1 chosen (API only, the UI never offers it) | message |
| `location_empty` / `pallet_mismatch` | unload on a stale screen: the pallet already left, or the cell now holds another pallet | warning in the confirm dialog, "The map has been refreshed", Unload button removed (retrying the same action makes no sense) |

`pallet_mismatch` is a safeguard I added. The unload request carries the pallet id the
user was looking at. Without it, a technician on a 3-second-old screen could unload a
pallet someone else had just put in that cell.

The client also blocks a submit if the latest poll already shows the cell taken, and it
prevents double submits with a synchronous ref plus a disabled button. A network error
on a POST is **never retried automatically**, because the load might have succeeded.
The UI says the outcome is unknown and refreshes the map.

## 7. Live updates (polling)

- The map polls `/api/locations/` every **3 s**. The dashboard and the shuttle page poll
  every **10 s**. The user list loads once and refreshes after each change.
- `usePolling` uses a `setTimeout` chain, so the next poll starts only after the previous
  one finished, with no overlap. Only one request is in flight at a time. A refresh asked
  for mid-request (e.g. right after the user's own load) runs as soon as that request
  ends, so the screen never shows a response older than the user's own change.
- Polling **pauses while the tab is hidden** and refreshes immediately when it becomes
  visible again. That saves free-tier requests and battery.
- After a failed poll the last good data stays on screen with a "Reconnecting…" banner,
  and polling retries on its own.
- Worst case for another session's change: one interval plus one request, about 3–4 s
  locally, within the brief's 5 s. The Playwright `live-sync` test asserts the 5 s limit.
- The locations endpoint uses two SQL queries plus one for auth (a `Prefetch` of in-stock
  pallets, no N+1), checked with `assertNumQueries`.

Why polling and not WebSockets: the brief allows it, and Render's free tier plus WSGI
gunicorn would need Channels, Redis or a separate ASGI server. That's extra moving parts
for a 5×5 grid where each poll is one small JSON response.

## 8. Occupancy history (dashboard chart)

**Definition.** For each of the last 7 calendar days in **Asia/Kolkata** (`TIME_ZONE`):
a storage location counts as occupied on day D if its pallet was loaded at or before
**23:59:59.999999 local time on D** and not unloaded by then. **Today** uses the current
time instead of end of day, so the last bar always equals the live count on the map.
**Free = 24 − occupied.** A1 is never counted.

- It is computed on request from `Pallet.loaded_at` / `unloaded_at`
  (`services.occupancy_history`, 7 small COUNT queries). Nothing is pre-aggregated, so
  real operations show up in the history immediately and can't drift from the current state.
- A pallet loaded and unloaded on the same past day doesn't count for that day. The value
  is an end-of-day snapshot, not a daily maximum. The dashboard states this in plain words
  and shows the API's exact definition string.
- **Sample history.** `seed_demo` replays 7 days of loads and unloads through the same
  service functions, with historical timestamps. Randomness is seeded with a fixed number
  plus the date, so a fresh database seeded on the same day gets identical history. It
  only appends after the latest demo movement and avoids cells that real pallets use, so
  sample data never contradicts real data. On a later day, re-running it tops up only the
  days that have no sample activity. The hosted deploy runs it on every build.
- Chart: stacked bars (occupied red at the bottom, free green on top, y-axis fixed 0–24).
  Each bar is the whole warehouse split in two, and the axis never rescales. Legend,
  tooltip and a table with the same numbers mean colour isn't the only cue.

## 9. Accessibility and mobile

Every cell shows colour, an icon and a text state (FREE / OCCUPIED / TRANSFER, plus the
pallet number). Storage cells are real buttons with descriptive `aria-label`s. A1 is
visually distinct (blue-grey, stripes, dashed border) and not clickable. At phone width
the grid stays square with no horizontal scroll, details open as a bottom sheet,
navigation moves into a drawer, dialogs go full screen and the dashboard tables become
cards. Colours keep white text above 4.5:1 contrast.

## 10. Assumptions and decisions (summary)

| Topic | Decision |
| --- | --- |
| Uniqueness | Pallet number and barcode unique **among pallets in stock** only, so they can be reused after unload |
| Deletion | No DELETE for users or pallets. Access removal and unload keep history |
| Role assignment | Admin can assign any role, guarded by the self and last-admin rules |
| Login failures | 400 wrong credentials, 403 disabled (only after a correct password). No rate limiting (deferred) |
| Time | Server stores UTC. "Day" means Asia/Kolkata. The browser shows times in the viewer's zone |
| Stale screens | Server re-checks everything. Unload carries the pallet id. Client marks taken cells "(no longer free)" |
| Demo data | `PLT-DEMO-` prefix, reserved in the load API. `reset_demo` is destructive, needs `--yes-really-reset`, and refuses a hosted DB without `--allow-hosted-database` |
| Secrets | Demo passwords come only from `EVAL_*`. Never printed, never committed. `SECRET_KEY` required whenever `DATABASE_URL` is set |

## 11. Trade-offs

- **Polling vs push.** Simple and robust on free hosting, at the cost of up to ~3 s
  latency and a request every 3 s per open map.
- **Token in localStorage.** Simple across two origins, but readable by injected
  script. An httpOnly cookie would need CSRF handling and a same-site setup.
- **History computed live** with a few COUNT queries. Fine at this size. A large
  warehouse would want a nightly snapshot table.
- **One worker in Playwright.** The tests share one API and the demo accounts. Serial
  runs keep them deterministic at the cost of ~90 s per run.
- **Conservative library majors** (React Router 7, MUI 7, Vite 7, TypeScript 5.9)
  instead of the newest majors, so I can explain every API in use. Exact pins for
  reproducibility.

## 12. Deferred work (what I'd do with more time)

- Server push (SSE or WebSockets via Django Channels) instead of polling.
- Login rate limiting and lockout (needs a shared cache, so it doesn't break the test suite).
- Move/relocate a pallet between cells, edit pallet details, multiple shuttles and
  shuttle status changes tied to operations.
- httpOnly-cookie sessions, plus an audit log page for user-admin actions.
- Nightly occupancy snapshots, a longer or selectable history range, and CSV export for auditors.
- Running the Playwright suite against Postgres in CI (GitHub Actions) as well as SQLite,
  and a real concurrent-load test on Postgres.
- Code-splitting the main bundle (currently ~614 kB, ~193 kB gzipped).
