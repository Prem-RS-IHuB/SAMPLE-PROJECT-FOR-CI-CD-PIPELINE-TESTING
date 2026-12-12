# Project Handoff — 24/7 Scheduled Multi-Environment Smoke & Drift Monitor

This document gives any AI agent or developer full context on the **TaskFlow** multi-environment sample system in this repository and how it connects to the external **24/7 Drift Monitor** platform.

---

## 1. Core Concept & Architecture

The project is split into **two parts**:

1. **This Repository (`TaskFlow` Target Environments):**
   Three standalone sample applications (**`dev`**, **`stage`**, **`prod`**) with realistic environment differences (versions, rate limits, log levels, DB pool sizes, and `helmet` security headers), exposed through a single reverse-proxy gateway (`gateway.js` on port `8080`) so a single free-tier `ngrok` tunnel can expose everything.
   - *Note:* Static `baseline.json` files were intentionally removed. Drift detection compares live API responses against **dynamically captured snapshots** stored in MongoDB.

2. **External Monitor System (Separate Next.js + Express + MongoDB + SNS Workbench):**
   - **Frontend (`Next.js` + TypeScript):** Onboarding wizard (URL, `/health` path, monitored endpoints with `Protected` toggles, and masked login credentials), live KPI cards, expandable JSON shape diff viewer, **"Accept as New Shape"** button, and run history timeline.
   - **Monitor Backend (`Express` + TypeScript + `MongoDB`):** Manages `targets`, `snapshots`, and `runs` collections in MongoDB. Masks stored login passwords from the UI (`hasPassword: true`; updating requires re-typing the full password). Does **not** trigger SNS webhooks.
   - **Monitoring Engine (`SNS Workbench`):** Pulls targets and credentials directly from MongoDB on two schedules:
     - **5-Min Cron (Fast Uptime Pulse + First-Run Catcher):** Hits `healthPath` (`/health`) for active targets, and immediately runs full schema collection for any target marked `status: "pending_first_run"`.
     - **60-Min Cron (Deep Drift & Auth Audit):** Logs in (if any endpoint is protected), checks `401` enforcement without a token and `200` with a JWT token, recursively extracts JSON shape trees (keys + types), diffs against `snapshots`, writes to `runs`, and alerts only on state transitions (`lastAlertedStatus`).

---

## 2. Repository Structure & Ports

| Service | Directory / File | Local Port | Gateway Path (`:8080`) |
| --- | --- | --- | --- |
| **dev** (Express + built React) | `environments/dev/` | `4001` (Vite dev: `5171`) | `/dev/*` → `127.0.0.1:4001/*` |
| **stage** (Express + built React) | `environments/stage/` | `4002` (Vite dev: `5172`) | `/stage/*` → `127.0.0.1:4002/*` |
| **prod** (Express + built React) | `environments/prod/` | `4003` (Vite dev: `5173`) | `/prod/*` → `127.0.0.1:4003/*` |
| **Monitor Backend** (external) | *(separate repo/folder)* | `3001` | `/backend/*` → `BACKEND_TARGET/*` (`127.0.0.1:3001`) |
| **Gateway** | `gateway.js` | `8080` (`0.0.0.0`) | Entrypoint for `ngrok http 8080` |

### Key Root Files
- `gateway.js` — Zero-dependency Node HTTP reverse proxy routing `/dev/*`, `/stage/*`, `/prod/*`, and `/backend/*`.
- `start-all.js` & `package.json` — `npm start` launches `dev`, `stage`, `prod`, and `gateway.js` together.
- `Dockerfile` & `.dockerignore` — Builds all 3 React+Vite frontends (`frontend/dist`, served directly by Express) and runs all 3 backends + `gateway.js` in one container exposing port `8080`.

---

## 3. Target App API & Auth Contract (`dev`, `stage`, `prod`)

All three environments expose the same routes and seeded demo user:

- **Demo Credentials:** `email`: `demo@taskflow.io` | `password`: `Password123!`
- **Endpoints:**
  - `GET /health` *(Public)* — Returns `{ status: "ok", env, version, uptimeSec, checks: { database, auth } }`
  - `GET /api/v1/config` *(Public)* — Returns `{ env, version, region, config: { logLevel, rateLimitRpm, strictCsp, dbPoolSize } }`
  - `POST /api/v1/auth/login` *(Public)* — Expects `{ email, password }`; returns `{ token, user }` (logs incoming `req.body` to stdout for debugging)
  - `POST /api/v1/auth/register` *(Public)* — Creates a new user and returns `{ token, user }`
  - `GET /api/v1/auth/me` *(Protected)* — Requires `Authorization: Bearer <token>`
  - `GET /api/v1/tasks` *(Protected)* — Returns `401` without token; `200` with `{ env, items, total }` when authenticated
  - `POST /api/v1/tasks`, `PATCH /api/v1/tasks/:id`, `DELETE /api/v1/tasks/:id` *(Protected)*

### Environment Differences
- **`dev`** (`2.5.0-dev.14`, `us-east-1-dev`): `logLevel: debug`, `rateLimitRpm: 1000`, `strictCsp: false`, `dbPoolSize: 5`, no `X-Frame-Options`, no `HSTS`.
- **`stage`** (`2.4.2-rc.3`, `us-east-1-stage`): `logLevel: info`, `rateLimitRpm: 300`, `strictCsp: true`, `dbPoolSize: 15`, `X-Frame-Options: DENY`, no `HSTS`.
- **`prod`** (`2.4.1`, `us-east-1-prod`): `logLevel: warn`, `rateLimitRpm: 120`, `strictCsp: true`, `dbPoolSize: 50`, `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`.

---

## 4. Running Locally or with Docker + ngrok

### Option A: Local Node.js
```sh
npm start
ngrok http 8080
```

### Option B: Docker (with Colima / Docker Desktop)
```sh
docker build -t taskflow-multi-env .
docker run --rm -p 8080:8080 -e BACKEND_TARGET=http://host.docker.internal:3001 taskflow-multi-env
ngrok http 8080
```

*(Omit `-e BACKEND_TARGET=...` if you don't need `/backend/*` forwarded to port `3001` on the host.)*
