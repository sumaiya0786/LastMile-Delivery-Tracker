# Last-Mile Delivery Tracker

A full-stack delivery management platform for customers, delivery agents and operations administrators. Create shipments, calculate delivery charges, assign agents, and track the full delivery lifecycle.

**Live application:** [Open Last-Mile Delivery Tracker](https://lastmile-delivery-tracker-frontend.onrender.com/)
**API:** [Health endpoint](https://lastmile-delivery-tracker-wcgq.onrender.com/api/health)

## How it works

```mermaid
flowchart TD
    C[Customer] --> UI[React web dashboard]
    A[Delivery agent] --> UI
    O[Operations admin] --> UI
    UI <-->|HTTPS REST API + JWT| API[Node.js / Express API]
    API --> AUTH[Role-based access]
    AUTH --> PRICE[Pricing engine]
    AUTH --> ORDER[Order workflow]
    AUTH --> ASSIGN[Agent assignment]
    AUTH --> TRACK[Tracking and notifications]
    PRICE --> QUOTE[Slabs, volumetric weight, zone, B2B, COD and GST]
    QUOTE --> ORDER
    ASSIGN --> ELIGIBLE[Available agents: destination zone, then adjacent zones]
    ELIGIBLE --> ORDER
    ORDER --> CHECK[Validated transitions and OTP handover]
    CHECK --> TRACK
    ORDER <--> DB[(MongoDB Atlas)]
    AUTH <--> DB
    ASSIGN <--> DB
    TRACK <--> DB
    TRACK --> UI
```

### Delivery lifecycle
```mermaid
flowchart LR
    Created --> Confirmed --> Assigned --> Picked_up --> In_transit --> Out_for_delivery
    Confirmed --> Pending_assignment --> Assigned
    Out_for_delivery -->|Verified OTP| Delivered
    Out_for_delivery --> Failed_attempt --> Rescheduled --> Out_for_delivery
    Out_for_delivery --> Address_exception -->|Address corrected| Out_for_delivery
    Failed_attempt -->|Admin resolution| Returned
```

Cancellation, damaged/lost shipments and exceptional states have separate role-based rules and an audit trail. Agent distance is simulated, not live GPS.

## Features

- **Customer:** create and quote shipments, review charges, track status history, request cancellation, correct addresses and reschedule eligible deliveries.
- **Agent:** manage availability, see assigned deliveries, record progress and exceptions, verify the customer's OTP at handover.
- **Admin:** confirm orders, run automatic assignment or manually reassign pre-pickup shipments, manage users, review exceptions and inspect analytics/audit logs.
- **Pricing:** one server-side calculation for quotes and orders, with weight slabs, volumetric weight, intra/inter-zone rates, B2B discount, COD fee and GST. Rate and zone configuration lives in backend source, not editable through an admin rate-card screen.
- **Reliability:** order submission keys, duplicate detection, guarded concurrent writes, customer-only OTP visibility, temporary lockout after repeated invalid OTPs, route-level authorization and input validation.

## Pricing rules

Chargeable weight is the greater of actual and volumetric weight (length × width × height / 5000), rounded up to the next 0.5 kg. The existing base tariff is unchanged:

| Weight up to | Base shipping |
|---|---:|
| 0.5 kg | ₹40 |
| 1 kg | ₹60 |
| 2 kg | ₹95 |
| 5 kg | ₹165 |
| 10 kg | ₹290 |
| Above 10 kg | ₹28 per extra kg |

The B2B discount is 20% of shipping; inter-zone surcharge is 25% of discounted shipping; COD costs ₹30; GST is 18%. Final totals are rounded to the nearest rupee. Quotes reject nonpositive, nonfinite and unrealistic inputs (maximum 10,000 kg and 1,000 cm per dimension).

## Project structure

```text
project/
  backend/
    server.js         Express entry point
    src/
      lib/            Pricing, zones, workflow, assignment, authentication
      middleware/     Authorization
      models/         MongoDB models
      routes/         REST endpoints
    test/             Regression tests
  frontend/
    public/           HTML entry
    src/
      components/     Shared UI components
      context/        Authentication state
      lib/            API and utilities
      pages/          Customer, agent and admin screens
```

## Run locally

Prerequisites: Node.js (modern LTS), npm, and a MongoDB database.

**Backend**
```bash
cd project/backend
npm ci
npm test
npm start
```

Create `project/backend/.env` before starting. Use your own private values:
```dotenv
MONGO_URL=<mongodb-connection-string>
DB_NAME=lastmile
JWT_SECRET=<strong-random-secret>
PORT=8000
CORS_ORIGINS=http://localhost:3000
ADMIN_EMAIL=<admin-email>
ADMIN_PASSWORD=<admin-password>
DEMO_PASSWORD=<demo-password>
```
The seed initializes missing demo/admin accounts and does not reset existing passwords. Never commit environment files.

**Frontend**
```bash
cd project/frontend
npm ci --legacy-peer-deps
npm start
```
Set `REACT_APP_BACKEND_URL=http://localhost:8000` in `project/frontend/.env`. Open http://localhost:3000.

## API overview

| Module | Routes |
|---|---|
| Authentication | `/api/auth/register`, `/login`, `/me`, `/logout` |
| Pricing | `POST /api/pricing/quote` |
| Orders | `/api/orders`, `/:id`, `/:id/history`, `/:id/transition`, `/:id/cancel`, `/:id/reschedule`, `/:id/address` |
| Agent | `/api/agent/stats`, `/availability` |
| Admin | `/api/admin/stats`, `/agents`, `/users`, `/orders/:id/confirm`, `/auto-assign`, `/assign`, `/override`, `/audit` |
| Metadata | `/api/meta/config`, `/notifications`, `/notifications/read` |
| Health | `GET /api/health` |

## Deployment

The existing Render services deploy from the main branch. Backend root: `project/backend`; frontend root: `project/frontend`. Configure private MongoDB and JWT values on Render, and set the frontend backend URL to the deployed API origin. Keep the existing SPA rewrite to `index.html`.

See [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for the original design notes.
