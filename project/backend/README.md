# LastMile Delivery Tracker — Backend (Node.js / Express / MongoDB)

This is a **1:1 rewrite of the original Python/FastAPI backend into Node.js**,
keeping every route, every request/response shape, and every business rule
identical — so the existing React frontend needed **zero changes** beyond
pointing `REACT_APP_BACKEND_URL` at this server.

Stack: **Express 5, Mongoose (MongoDB), JWT auth (jsonwebtoken), bcryptjs.**

## Why nothing else changed

The original Python backend's real value was never "written in Python" — it
was the *design*: a strict order state machine, a zone/adjacency-aware
auto-assignment strategy, and an admin-configurable rate card. All of that
logic is ported line-for-line into plain JS modules under `src/lib/`:

| Python file      | Node equivalent           | What it does |
|-------------------|---------------------------|---------------|
| `pricing.py`       | `src/lib/pricing.js`      | Volumetric weight, weight slabs, inter-zone surcharge, COD fee, GST |
| `workflow.py`       | `src/lib/workflow.js`     | The order status state machine (who can move what, from where, to where) |
| `zones.py`          | `src/lib/zones.js`        | Area → zone mapping + zone adjacency table |
| `services.py`        | `src/lib/services.js`    | OTP/tracking-ID generation, status logging, auto-assignment, notifications |
| `core.py` (auth bits) | `src/lib/jwt.js`, `src/lib/password.js`, `src/middleware/auth.js` | JWT issuing/verification, password hashing, route guards |
| `seed.py`             | `src/lib/seed.js`        | Idempotent demo data (admin, agents, customers, orders in every status) |

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then fill in MONGO_URL, JWT_SECRET, etc.
npm start               # or: npm run dev  (auto-restarts on change)
```

The server auto-creates all MongoDB indexes and seeds demo data on first
boot (same as the Python version's `@app.on_event("startup")`).

### Getting a MongoDB connection string

- **Local**: install MongoDB Community Edition, then `MONGO_URL=mongodb://localhost:27017`
- **Free hosted (recommended for deployment)**: [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) free tier → create a cluster → "Connect your application" → copy the `mongodb+srv://...` URL

### `.env` reference

See `.env.example`. Required: `MONGO_URL`, `DB_NAME`, `JWT_SECRET`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD`. `CORS_ORIGINS` should list
your deployed frontend URL(s) in production.

### Demo accounts (created by the seeder)

| Role | Email | Password |
|---|---|---|
| Admin | value of `ADMIN_EMAIL` | value of `ADMIN_PASSWORD` |
| Agent (West, available) | agent.west@lastmile.dev | value of `DEMO_PASSWORD` |
| Agent (North, offline) | agent.north@lastmile.dev | value of `DEMO_PASSWORD` |
| Customer | customer@lastmile.dev | value of `DEMO_PASSWORD` |

## Rate calculation engine

Everything happens in `src/lib/pricing.js`, called from the `/api/pricing/quote`
and `/api/orders` (create) routes. Nothing is duplicated or reimplemented on
the client — the frontend only ever displays what this endpoint returns.

1. **Volumetric weight** = `(L × W × H in cm) ÷ 5000`
2. **Chargeable weight** = `max(actual weight, volumetric weight)`, rounded
   **up** to the nearest 0.5 kg (a courier never bills you for less than what
   they carried)
3. **Slab charge** — chargeable weight is looked up against admin-defined
   weight slabs (`0–0.5kg → ₹40`, `0.5–1kg → ₹60`, … `5–10kg → ₹290`); above
   the top slab, every extra kg (rounded up) is billed at a flat per-kg rate
4. **Minimum charge** — the slab charge is floored at `MIN_SHIPPING_CHARGE`
   (₹40) so no order is ever billed for less
5. **Inter-zone surcharge** — if pickup and drop resolve to *different* zones,
   add 25% of the shipping charge (zone detection below)
6. **COD fee** — flat ₹30 add-on if `payment_mode = COD`
7. **GST** — 18% on top of `(shipping + surcharge + COD fee)`
8. **Total** — rounded to the nearest rupee

The full breakdown (every line above, as numbers) is returned to the
frontend so `PriceBreakdown.jsx` can render it transparently before the
customer confirms — nothing is hidden or computed client-side.

## Zone detection

Each serviceable locality ("area") is a hardcoded entry in
`src/lib/zones.js` mapping it to one of 5 zones (`WEST/EAST/NORTH/SOUTH/CENTRAL`
around Ahmedabad, matching the original seed data). On quote/order creation,
the pickup and drop areas are resolved to zones by direct lookup — if the
two zones differ, the order is inter-zone and the 25% surcharge applies.

*(To make this admin-configurable instead of hardcoded, move `AREA_ZONE`
into a MongoDB collection with simple CRUD endpoints — the lookup call sites
in `pricing.js`/`orders.js` wouldn't need to change.)*

## Auto-assignment logic

`findAgentForZone()` in `src/lib/services.js`:

1. Look for an **available** agent (`role: agent`, `active: true`,
   `availability: "AVAILABLE"`) whose home `zone` matches the delivery's
   destination zone.
2. If none, fall back to agents in **adjacent zones** (`ADJACENT_ZONES` in
   `zones.js` — e.g. `WEST` is adjacent to `CENTRAL` and `NORTH`).
3. Among candidates, sort by simulated distance (`sim_distance_km`) then
   `priority`, and pick the first — a stand-in for "nearest agent" in the
   absence of live GPS pings.
4. If still nobody, the order is set to `PENDING_ASSIGNMENT` instead of
   failing, and both the customer and admin are notified — the order is
   never stuck in a silent/broken state.

Admins can also **manually** assign any available agent
(`POST /api/admin/orders/:id/assign`), which records `manual: true` on the
`Assignment` audit row so you can always see whether a match was automatic
or overridden.

## Order status lifecycle & immutable tracking history

`src/lib/workflow.js` defines the full state machine as a
`{status: {nextStatus: [allowedRoles]}}` table — 16 statuses including
exception paths (`DAMAGED`, `LOST`, `ADDRESS_EXCEPTION`,
`CANCELLATION_REQUESTED`). Every transition:

- Is validated against this table (`validateTransition`) — illegal
  transitions and role violations are rejected with a 409.
- Requires a `reason` for any status in `REASON_REQUIRED` (cancellations,
  failed attempts, damage, loss, reschedules, etc.).
- Is **appended** (never edited) to the `StatusHistory` collection via
  `logEvent()` — `actor`, `from_status`, `to_status`, `reason`, `metadata`,
  and a timestamp. `GET /api/orders/:id/history` replays this collection in
  order to reconstruct the full timeline. Nothing in this collection is ever
  updated or deleted, so the audit trail is tamper-evident by construction.
- Failed deliveries increment `attempt_count`; after `MAX_ATTEMPTS` (2), only
  an admin can move the order forward, forcing human review instead of an
  infinite retry loop.

Admins can also **override** any order to any status via
`POST /api/admin/orders/:id/override` (bypassing the state machine when
required — e.g. correcting a mis-keyed status), which is explicitly flagged
in the audit log (`bypassed_matrix: true`) so it's always visible that a
transition skipped normal validation.

## Failed delivery → reschedule flow

1. Agent marks an out-for-delivery order `FAILED_ATTEMPT` with a reason.
   `attempt_count` increments; the customer is notified immediately.
2. Customer (or agent/admin) calls `POST /api/orders/:id/reschedule` with a
   new `scheduled_date` and reason → status becomes `RESCHEDULED`.
3. Agent later moves it back to `OUT_FOR_DELIVERY` for the new attempt (the
   *same* agent stays assigned — reassignment only happens if an admin
   explicitly sets it back to `PENDING_ASSIGNMENT`).
4. If `attempt_count` hits `MAX_ATTEMPTS`, only an admin can reschedule
   again or move the order to `RETURNED`/`CANCELLED`.

## API reference

All routes are prefixed `/api`. Auth is a JWT, sent either as an
`httpOnly` cookie (`access_token`, set automatically on login/register) or
as `Authorization: Bearer <token>` (the frontend does both — cookie primary,
header fallback via a token cached in `localStorage`). Error responses are
always `{ "detail": "message" }`, matching what the frontend's `apiError()`
helper expects.

### Auth — `/api/auth`
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/register` | Public | Creates a `customer` account |
| POST | `/login` | Public | 5 failed attempts → 15 min lockout per IP+email |
| GET | `/me` | Any authed user | Current user profile |
| POST | `/logout` | Any authed user | Clears the auth cookie |

### Meta — `/api/meta`
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/config` | Public | Zones, areas, status list, transition table, rate card constants |
| GET | `/notifications` | Any authed user | Last 60 notifications for you |
| POST | `/notifications/read` | Any authed user | Marks all as read |

### Pricing — `/api/pricing`
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/quote` | Any authed user | Charge preview before placing an order |

### Orders — `/api/orders`
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/` | customer, admin | Admin must pass `customer_id`. Duplicate-submission protection via a content fingerprint |
| GET | `/` | Any authed user | Auto-scoped: customers see their own, agents see assigned, admins see all. Filters: `status`, `zone`, `agent_id`, `search` |
| GET | `/:id` | Owner/assigned agent/admin | Includes `allowed_transitions` for the caller's role |
| GET | `/:id/history` | Owner/assigned agent/admin | Full immutable status timeline |
| POST | `/:id/transition` | Role-dependent (see workflow table) | `DELIVERED` requires the correct `otp` |
| POST | `/:id/cancel` | customer, admin | Pre-pickup → `CANCELLED` directly; post-pickup → `CANCELLATION_REQUESTED` (needs admin) |
| POST | `/:id/reschedule` | customer, agent, admin | Requires `scheduled_date` + `reason` |
| POST | `/:id/address` | customer, admin | Recomputes the charge if the destination zone changes |

### Agent — `/api/agent`
| Method | Path | Who |
|---|---|---|
| PATCH | `/availability` | agent |
| GET | `/stats` | agent |

### Admin — `/api/admin`
| Method | Path | Notes |
|---|---|---|
| GET | `/stats` | Dashboard counters |
| GET | `/agents` | All agents + live order counts |
| GET | `/users` | All users |
| PATCH | `/users/:id/active` | Deactivate/reactivate (not admins) |
| POST | `/orders/:id/confirm` | `CREATED → CONFIRMED` |
| POST | `/orders/:id/auto-assign` | Runs the nearest-agent algorithm |
| POST | `/orders/:id/assign` | Manual agent pick |
| POST | `/orders/:id/override` | Force any status, with a mandatory reason |
| GET | `/audit` | Full cross-order status-history feed |

## Database schema (MongoDB collections)

- **users** — `name, email(unique), password_hash, role[customer|agent|admin],
  phone, active, zone, availability, sim_distance_km, priority, created_at`
- **orders** — full order record incl. embedded `price_breakdown` object,
  `status`, `agent_id`, `attempt_count`, `reschedule_count`,
  `needs_admin_review`, `otp`, `dedupe_key` (unique fingerprint for duplicate
  protection)
- **statushistories** — insert-only audit log: `order_id, actor_id,
  actor_name, actor_role, from_status, to_status, reason, metadata,
  created_at`
- **assignments** — every assignment event (manual or auto), for audit/analytics
- **notifications** — in-app notification feed (this is the "email/SMS"
  channel — see below)
- **loginattempts** — brute-force lockout counters, auto-expires when reset

Indexes mirror the original Python `startup` handler exactly (unique email,
unique tracking_id, compound indexes for the common query patterns).

## Notifications

The original spec asks for email/SMS on every status change. This backend
implements that as an **in-app notification feed** (`notifications`
collection, surfaced via `/api/meta/notifications`) rather than wiring a
specific email provider, so it works instantly with zero external
credentials. To add real email, the cleanest hook point is
`pushNotification()` in `src/lib/services.js` — add an
[SMTP send via `nodemailer`](https://nodemailer.com/) (free tier: Gmail app
password, Brevo, or Mailtrap) right after the `Notification.create(...)` call.

## Known pre-existing frontend quirk (unrelated to this backend swap)

The React app (created with `create-react-app` + `craco`) has a dependency
tree that conflicts with itself under modern Node (18+): several older
transitive packages (`file-loader`, `babel-loader`, the built-in TS checker)
bundle an old `ajv-keywords@3.x` that only works with `ajv@6`, while
`schema-utils` (used broadly across the toolchain) needs `ajv@8`. This is a
known issue with CRA5, which hasn't been actively maintained since 2023 —
not something introduced by this backend rewrite. It's fixed here with
scoped `overrides` in `frontend/package.json` (giving the old consumers
their own private `ajv@6` copy while everything else uses `ajv@8`) plus
`DISABLE_ESLINT_PLUGIN=true` in `frontend/.env` (the bundled ESLint webpack
plugin has the same conflict and isn't needed — run lint separately with
`npx eslint src` if you want it). If you hit further build issues, running
frontend tooling on Node 18 LTS avoids this class of problem entirely.
