# TennisOnTable — Production Deployment Report

Deployment guide for **Frontend → Vercel**, **Backend → Render**, **Database → NeonDB PostgreSQL**, and **Auth → Clerk**.

---

## 1. What Was Cleaned & Changed

- [x] **Repo & Security Audit**
  - Confirmed zero tracked `.env`, `.xlsx`, `.xls`, `.pdf`, `.mp4`, `.pt`, `.onnx`, `dist/`, `backend/dist/`, or `node_modules/` files.
  - Confirmed zero stray debug `console.log()` calls in `src/` and `backend/src/` (only 3 server lifecycle logs in `backend/src/server.ts`).
  - Confirmed zero phone numbers, UTRs, payment screenshots/URLs, or contact fields inside `backend/prisma/seeds/*.json`.
  - Confirmed zero hardcoded `localhost` fallbacks in production paths (`src/lib/apiClient.ts` throws if `VITE_API_URL` is missing/non-HTTPS in production; `backend/src/config/env.ts` requires explicit HTTPS origins in production).
  - Confirmed `cv-training/` remains completely isolated from both Vercel and Render builds (neither platform installs Python or touches `cv-training/`).
- [x] **`.gitignore`** — Added `*.xlsx`, `*.xls`, and `*.pdf` rules while keeping `backend/prisma/seeds/bmtt_*.json` tracked.
- [x] **Backend (`backend/`)**
  - `backend/package.json` — Updated `"build": "prisma generate && tsc"`, added `"migrate:deploy": "prisma migrate deploy"`, kept `"start": "node dist/server.js"` (exact compiled entry point for `src/server.ts`), `"prisma:deploy"`, and `"seed:tournaments": "tsx prisma/seedAllTournaments.ts"`.
  - `backend/src/app.ts` — Added `app.set('trust proxy', 1)` for Render's reverse proxy (accurate `req.ip` rate-limiting).
  - `backend/src/server.ts` — Bound Express explicitly to `0.0.0.0:${env.port}` (`process.env.PORT` injected by Render; defaults to `5000` locally).
  - `backend/src/config/env.ts` — Merged `ALLOWED_ORIGINS` (optional, comma-separated) with `FRONTEND_URL` for strict HTTPS CORS origin enforcement in production.
  - `backend/src/services/realtimeService.ts` — Added `X-Accel-Buffering: no` alongside `Cache-Control: no-cache, no-transform` for unbuffered SSE live streams behind Render/Nginx.
  - `backend/.env.example` — Updated with full production variable placeholders.
  - `render.yaml` — Added Render Blueprint at repo root for one-click setup of `tennisontable-backend` (free tier).
- [x] **Frontend (root)**
  - `vercel.json` — Added SPA fallback rewrite (`/(.*)` → `/index.html`) so React Router v7 routes (`/watch/:tournamentId`, `/tv/:tournamentId`, `/watch/players/:id`, `/participants/:id`, `/my-analytics`) never 404 on refresh.
  - `.env.example` — Updated with production placeholder values for `VITE_API_URL` and `VITE_CLERK_PUBLISHABLE_KEY`.
  - Verified all frontend `fetch()` and `EventSource` calls read `import.meta.env.VITE_API_URL` via `src/lib/apiClient.ts` (trailing slashes stripped, HTTPS enforced in prod).

> **Important Note on Backend Entry File & Clerk Keys**
> - The compiled backend entry file is **`dist/server.js`** (from `backend/src/server.ts`), not `dist/index.js`. Use `npm run start` on Render.
> - When `NODE_ENV=production`, `backend/src/config/env.ts` strictly enforces:
>   - Both **`DATABASE_URL`** (pooled) and **`DIRECT_URL`** (direct) with **`?sslmode=require`**.
>   - Production Clerk keys starting with **`sk_live_`** and **`pk_live_`**. (If you temporarily deploy using Clerk dev keys, `NODE_ENV=production` will throw on boot until live keys are configured.)

---

## 2. Step 1 — NeonDB PostgreSQL (Migrations & 3-Tournament Seed)

1. In your NeonDB Console → **Connection Details**, copy both connection strings with TLS enabled:
   - **Pooled connection** (`DATABASE_URL`):
     ```text
     postgresql://USER:PASSWORD@ep-your-host-pooler.region.aws.neon.tech/neondb?sslmode=require
     ```
   - **Direct connection** (`DIRECT_URL`):
     ```text
     postgresql://USER:PASSWORD@ep-your-host.region.aws.neon.tech/neondb?sslmode=require
     ```
2. Run Prisma migrations and seed all 3 BMTT tournaments (`T1`, `T2`, `T3`) against NeonDB from your local terminal (with `DATABASE_URL` and `DIRECT_URL` set in `backend/.env`):
   ```powershell
   cd f:\Downloads\PROJECTS\TennisOnTable\backend
   npx prisma migrate deploy
   npm run seed:tournaments
   ```
   Expected seed output:
   - **3 tournaments**: `Tournament 1 (Jul 2025)`, `Tournament 2 (Jan 2026)`, `Tournament 3 (Aug 2026)`
   - **51 unique canonical players** (`Vishwanath Patil` alias-merged with `V Patil`; `Satish DN` kept separate from `Sathish Karanth`)
   - **277 total matches** (`110 + 70 + 97`, with `9` walkovers flagged `isWalkover: true`)

---

## 3. Step 2 — Render (Backend Web Service)

You can either click **New → Blueprint** on Render (using `render.yaml` at the repo root) or create a **Web Service** manually with these exact settings:

| Setting | Value |
|---|---|
| **Root Directory** | `backend` |
| **Runtime** | `Node` |
| **Plan** | `Free` |
| **Build Command** | `npm ci && npm run build` |
| **Start Command** | `npm run start` |
| **Health Check Path** | `/api/health` |

*(Render sets `PORT` automatically; the server binds to `0.0.0.0:${PORT}`.)*

### Render Environment Variables

| Key | Value / Example | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Enables strict TLS, HSTS, HTTPS CORS, and live Clerk key checks |
| `DATABASE_URL` | `postgresql://...-pooler.../neondb?sslmode=require` | Neon pooled URL |
| `DIRECT_URL` | `postgresql://.../neondb?sslmode=require` | Neon direct URL (required by `env.ts` & Prisma) |
| `CLERK_SECRET_KEY` | `sk_live_...` | Clerk production secret key |
| `CLERK_PUBLISHABLE_KEY` | `pk_live_...` | Clerk production publishable key |
| `FRONTEND_URL` | `https://your-app.vercel.app` | Exact Vercel origin (no trailing slash; comma-separate multiple) |
| `ALLOWED_ORIGINS` | *(optional)* `https://custom.domain.com` | Merged with `FRONTEND_URL` if set |
| `MASTER_ORGANIZER_EMAIL` | `rsricharanrao@gmail.com` | Permanent Master Organizer (verified primary email) |

Copy your deployed Render URL (e.g., `https://tennisontable-backend.onrender.com`) for Step 3.

---

## 4. Step 3 — Vercel (Frontend Static Site)

Import the repository in Vercel and configure:

| Setting | Value |
|---|---|
| **Root Directory** | `.` *(repository root)* |
| **Framework Preset** | `Vite` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

`vercel.json` is already in the repo root and configures the SPA catch-all rewrite to `/index.html`.

### Vercel Environment Variables

| Key | Value / Example | Notes |
|---|---|---|
| `VITE_API_URL` | `https://tennisontable-backend.onrender.com` | HTTPS required, no trailing slash |
| `VITE_CLERK_PUBLISHABLE_KEY` | `pk_live_...` | Frontend publishable key only — never add `CLERK_SECRET_KEY` |

Deploy Vercel and copy your production URL (e.g., `https://your-app.vercel.app`).

---

## 5. Step 4 — Clerk & CORS Wiring

1. **Render CORS**: Set `FRONTEND_URL` in Render to your exact Vercel URL (`https://your-app.vercel.app`) with **no trailing slash**. If you add a custom domain or preview URL, comma-separate them in `FRONTEND_URL` or `ALLOWED_ORIGINS`. Save to trigger a Render redeploy.
2. **Clerk Allowed Origins / Domains**:
   - In the **Clerk Dashboard** (Production instance) → **Domains** / **Allowed origins**, add your final Vercel URL (`https://your-app.vercel.app`) and any custom domain.
   - Verify **Redirect URLs / Paths** allow returning to `/login`, `/dashboard`, `/participant`, and `/tournaments`.
   - Ensure Google OAuth (if enabled) has your Clerk production redirect URI authorized in Google Cloud Console.

---

## 6. Step 5 — Post-Deploy Smoke Test Checklist

1. **Backend Health**: Open `https://<your-render-url>/api/health` → expect HTTP `200` with `{"status":"ok","database":"connected",...}`. *(First request on Render free tier may take ~30–50s to wake.)*
2. **Public Spectator Hub (no login)**: Open `https://<your-vercel-url>/watch` → lists seeded/active tournaments without prompting Clerk login, and survives page refresh (SPA rewrite check).
3. **Zero-PII Public Player Analytics**: Click any player from `/watch` (opens `/watch/players/<id>`) and confirm `https://<your-render-url>/api/public/players/<id>/analytics` returns HTTP `200` with **no `email` or `phone` keys** in the JSON response.
4. **T1 / T2 / T3 Switcher & Spot-Checks**: Open **Pranav Kamath** (`All-Time: 34W–8L`, `T1: 12–2`, `T2: 10–3`, `T3: 12–3`, Elo chart shows `T1`/`T2`/`T3` markers) and **Harsh C** (`T3` debutant: `13W–2L`).
5. **Master Organizer Login & Protected APIs**: Sign in at `https://<your-vercel-url>/login` with `rsricharanrao@gmail.com` → lands on `/tournaments`, can access **Organizer Approvals** in `/settings`, and `GET /api/participants` returns `401` when called without a Clerk token.
