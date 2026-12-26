# TennisOnTable

Professional Table Tennis Tournament Management Platform with real-time live match scoring, bracket fixture generation, team rosters, leaderboards, and analytics.

## 1. Project Overview

TennisOnTable enables tournament organizers and participants to manage table tennis competitions end-to-end:

- **Role-Based Access**: Dedicated Organizer and Participant workflows powered by Clerk authentication and server-side authorization.
- **Tournament & Fixture Management**: Create singles, doubles, or team tournaments, register seeded participants, and generate single-elimination brackets.
- **Live Match Scoring**: Real-time point-by-point scoring with deuce detection, undo history, pause/resume controls, keyboard shortcuts, and Server-Sent Events (SSE) live updates.
- **Teams & Participants**: Player database with CSV import/export, win-rate tracking, and team roster management.
- **Analytics & Reporting**: Interactive charts, tournament standings, and CSV/JSON data exports.

---

## 2. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router v6, TanStack React Query, Recharts
- **Authentication**: Clerk (`@clerk/react` + `@clerk/express`)
- **Backend**: Node.js, Express, TypeScript, Zod, Helmet, CORS, Server-Sent Events (SSE)
- **Database & ORM**: NeonDB Serverless PostgreSQL (Free Tier) + Prisma ORM

---

## 3. Application Architecture

```
React + TypeScript + Vite (Frontend)
        │
        ├── Clerk React SDK (Sign-In, Sign-Up, Session Tokens)
        │
        ▼  (HTTPS REST API + Authenticated SSE + Bearer JWT)
Node.js + Express Backend
        │
        ├── @clerk/express (Server-Side Token Verification & Role Checks)
        ├── Prisma ORM (Parameterized Queries & Transactions)
        │
        ▼  (TLS / SSL Pooled Connection)
NeonDB PostgreSQL (Free Tier)
```

- The frontend **never** connects directly to NeonDB or holds secret keys.
- All database reads, writes, scoring transactions, and role checks occur on the Express backend.

---

## 4. Prerequisites (Windows)

- **Node.js** `v20+` (includes `npm` and `npx`) — [Download Node.js LTS](https://nodejs.org/)
- **Git** — [Download Git for Windows](https://git-scm.com/download/win)
- A **Neon** account (Free Tier) — [https://neon.tech/](https://neon.tech/)
- A **Clerk** account — [https://clerk.com/](https://clerk.com/)

Verify Node.js and npm in PowerShell:

```powershell
node -v
npm -v
```

---

## 5. NeonDB Account Setup

1. Visit [https://neon.tech/](https://neon.tech/) and sign up or log in.
2. Select the **Free Tier** plan (no local PostgreSQL installation required).

---

## 6. Creating a Neon Project and Database

1. In the Neon Console, click **New Project**.
2. Name the project `tennis-on-table`, select **PostgreSQL 16** (or latest), and choose the region closest to your backend deployment.
3. Click **Create Project**. Neon automatically creates a default database (e.g., `neondb`).

---

## 7. Obtaining Pooled and Direct Connection Strings

Prisma requires both a **pooled** connection string (for runtime queries) and a **direct** connection string (for schema migrations):

1. Open your project in the **Neon Console** → **Connection Details**.
2. **Pooled Connection (`DATABASE_URL`)**:
   - Ensure **Connection pooling** is checked (`-pooler` in the hostname).
   - Copy the URI, ensuring `?sslmode=require` is included.
3. **Direct Connection (`DIRECT_URL`)**:
   - Uncheck **Connection pooling** (no `-pooler` in the hostname).
   - Copy the URI, ensuring `?sslmode=require` is included.

---

## 8. Clerk Account Setup

1. Go to [https://dashboard.clerk.com/](https://dashboard.clerk.com/) and create an application named **TennisOnTable**.
2. Choose your preferred sign-in methods (Email + Password recommended; optionally Google/GitHub).
3. In the Clerk Dashboard, navigate to **API Keys**:
   - Copy the **Publishable key** (`pk_test_...` for development, `pk_live_...` for production).
   - Copy the **Secret key** (`sk_test_...` for development, `sk_live_...` for production).

Application roles are assigned by an administrator in Clerk's server-managed user metadata, not by signup form input. To grant organizer access, set `role` to `organizer` in the user's **Private metadata** in the Clerk Dashboard. Users without a valid server-managed role are participants by default. Existing local role records are synchronized from Clerk when the user next makes an authenticated API request.

---

## 9. Environment Variable Configuration

Never commit `.env` files to Git (they are ignored by `.gitignore`).

### Frontend (`TennisOnTable/.env`)

Copy `.env.example` to `.env` in PowerShell:

```powershell
Copy-Item .env.example .env
```

Fill in your values:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_publishable_key
VITE_API_URL=http://localhost:5000
```

### Backend (`TennisOnTable/backend/.env`)

Copy `backend/.env.example` to `backend/.env` in PowerShell:

```powershell
Copy-Item backend\.env.example backend\.env
```

Fill in your values:

```env
DATABASE_URL=postgresql://user:password@ep-example-pooler.region.aws.neon.tech/neondb?sslmode=require
DIRECT_URL=postgresql://user:password@ep-example.region.aws.neon.tech/neondb?sslmode=require
CLERK_SECRET_KEY=sk_test_your_clerk_secret_key
CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_publishable_key
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:8080
```

---

## 10. Database Migration Instructions

Run these commands in PowerShell from the `TennisOnTable\backend` directory:

```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
```

If you modify `backend\prisma\schema.prisma` during development, create a new migration with:

```powershell
npx prisma migrate dev --name describe_your_change
```

To inspect your NeonDB tables visually:

```powershell
npx prisma studio
```

---

## 11. Backend Startup Commands

From `TennisOnTable\backend`:

```powershell
# Development (with hot reload)
npm run dev

# Production build & start
npm run build
npm start
```

Verify backend liveness at `http://localhost:5000/api/health/live` and database readiness at `http://localhost:5000/api/health/ready`. The existing `/api/health` endpoint remains a readiness alias.

---

## 12. Frontend Startup Commands

Open a new PowerShell window in `TennisOnTable` (project root):

```powershell
npm install
npm run dev
```

The frontend runs at `http://localhost:8080`.

To build the frontend for production:

```powershell
npm run build
```

---

## 13. Production Deployment Instructions

### Backend (Render / Railway / Fly.io / Azure App Service)
1. Deploy the `backend/` directory as a Node.js service.
2. Build command: `npm install && npx prisma generate && npx prisma migrate deploy && npm run build`
3. Start command: `npm start`
4. Set environment variables in your host's dashboard:
   - `DATABASE_URL` (Neon pooled connection string with `sslmode=require`)
   - `DIRECT_URL` (Neon direct connection string with `sslmode=require`)
   - `CLERK_SECRET_KEY` (Clerk production secret key)
   - `CLERK_PUBLISHABLE_KEY` (Clerk production publishable key)
   - `NODE_ENV=production`
   - `PORT=5000` (or platform-assigned port)
   - `FRONTEND_URL=https://your-frontend-domain.com`

   Production startup fails when required database, Clerk live-key, or HTTPS frontend-origin configuration is missing or invalid. Apply Prisma migrations as a release step before routing traffic to the new backend version.

### Frontend (Vercel / Netlify / Cloudflare Pages)
1. Deploy the repository root with build command `npm run build` and output directory `dist`.
2. Set environment variables:
   - `VITE_CLERK_PUBLISHABLE_KEY` (Clerk production publishable key)
   - `VITE_API_URL` (`https://your-backend-domain.com`)
3. In the Clerk Dashboard, add your production frontend domain under **Domains** / **Allowed Origins**.

---

## 14. Troubleshooting

- **`npm` not recognized or `Cannot find module '...node_modules\npm\bin\npm-prefix.js'` on Windows**:
  - This happens if `node.exe` is in `PATH` (for example on `E:\Desktop\`) without its accompanying `node_modules\npm` directory, or if a partial installation precedes your complete Node.js directory in `PATH`.
  - Fix by installing official Node.js LTS from [https://nodejs.org/](https://nodejs.org/) or ensuring `%LOCALAPPDATA%\Programs\nodejs` (with full `node_modules\npm`) is placed **before** any broken Node path in your Windows System/User `PATH`.
- **Database connection error (`P1001` / `503` on `/api/health`)**:
  - Verify `DATABASE_URL` uses the Neon **pooled** URI and `DIRECT_URL` uses the **direct** URI, both with `?sslmode=require`.
  - Free-tier Neon computes auto-suspend after inactivity and take 1–2 seconds to wake up on the first query. Retry once if the first request times out.
- **CORS error in browser console**:
  - Ensure `FRONTEND_URL` in `backend/.env` matches the exact origin of the frontend (e.g., `http://localhost:8080` or `https://your-app.vercel.app`). Multiple origins can be comma-separated.
- **401 Unauthorized on API requests**:
  - Ensure `VITE_CLERK_PUBLISHABLE_KEY` (frontend) and `CLERK_SECRET_KEY` (backend) belong to the **same** Clerk application instance.

## 15. Automated Tests

Run frontend tests and checks from the repository root:

```powershell
npm test
npm run build
```

Run backend tests and build from `backend/`:

```powershell
npm test
npm run build
```

Backend unit/security tests run without a database. The concurrency integration suite requires a dedicated, disposable PostgreSQL database: set `TEST_DATABASE_URL` to that database, set `DATABASE_URL` and `DIRECT_URL` to the same test connection, run `npx prisma migrate deploy`, then run `npm test`. Never point `TEST_DATABASE_URL` at production data; the suite creates and deletes test records. CI provisions an isolated PostgreSQL service and runs this suite automatically.
