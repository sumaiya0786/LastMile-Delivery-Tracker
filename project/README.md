# Last-Mile Delivery Tracker

Full-stack delivery management platform: customers place orders with
auto-calculated charges, admins manage zones/rate cards/agents, delivery
agents update live status, and everyone gets notified at every step.

**Stack:** React (frontend, unchanged from your original) + **Node.js /
Express / MongoDB** (backend — rewritten from Python/FastAPI so the whole
project is now JS/Node end-to-end, matching your skill set).

```
├── frontend/    React app (create-react-app + craco) — unchanged
└── backend/     Node/Express/MongoDB API — full rewrite of the old Python backend
```

## Quick start

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env      # fill in MONGO_URL (local Mongo or free MongoDB Atlas), JWT_SECRET, etc.
npm start                 # runs on http://localhost:8000, auto-seeds demo data
```

**2. Frontend** (separate terminal)
```bash
cd frontend
npm install --legacy-peer-deps
cp .env.example .env      # already points REACT_APP_BACKEND_URL at localhost:8000
npm start                 # runs on http://localhost:3000
```

Log in with the seeded demo accounts (see `backend/README.md` for the full
list) — an admin, four agents across different zones, and two customers.

## What changed from your upload

Your project (`mile-Delivery-main.zip`) had a Python/FastAPI + Motor(MongoDB)
backend. I rewrote it 1:1 in Node.js/Express/Mongoose — same routes, same
request/response bodies, same rate-calculation math, same order state
machine, same auto-assignment logic — so the React frontend needed **no
changes** beyond its `.env` pointing at the new backend's port. I also fixed
two pre-existing, unrelated frontend build issues (a dead dependency URL,
and an `ajv` version conflict in the CRA/craco toolchain under modern
Node) so `npm install` and `npm run build` both work cleanly now.

Full technical write-up — rate engine breakdown, zone detection, agent
assignment algorithm, failed-delivery/reschedule flow, complete API
reference, and DB schema — is in **`backend/README.md`**.

## Deploying

- **Backend**: Render, Railway, or Fly.io all support plain Node apps —
  set the env vars from `.env.example`, point `MONGO_URL` at a MongoDB Atlas
  free-tier cluster, deploy.
- **Frontend**: Vercel or Netlify — set `REACT_APP_BACKEND_URL` to your
  deployed backend's URL, keep `DISABLE_ESLINT_PLUGIN=true`.
- Update `CORS_ORIGINS` in the backend's env to your deployed frontend URL.
