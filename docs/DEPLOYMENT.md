# ShopSphere — Deployment Guide

This guide covers deploying ShopSphere to production using:
- **Frontend:** Vercel
- **Backend:** Railway or Render
- **Database:** Managed PostgreSQL (Neon, Supabase, Railway Postgres, or Render Postgres)
- **Payments:** Stripe (Test & Live Mode)
- **Media:** Cloudinary
- **Email:** SMTP (Resend, Brevo, SendGrid, or Mailtrap for testing)

---

## 1. Local Development with Docker Compose

```bash
cp .env.example .env
docker compose up -d postgres
cd backend && npm install && npx prisma migrate deploy && npx prisma db seed && npm run dev
cd frontend && npm install && npm run dev
```

Or run the entire stack in Docker:

```bash
docker compose up --build
```

## 2. Database Deployment (Managed PostgreSQL)

1. Provision a PostgreSQL 16 database on Railway, Render, Neon, or Supabase.
2. Copy the connection string into `DATABASE_URL` (append `?sslmode=require` if required by provider).
3. Run migrations during release/build:
   ```bash
   npx prisma migrate deploy
   ```
4. Seed initial catalog & demo admin account (only once on empty DB):
   ```bash
   npx prisma db seed
   ```

## 3. Backend Deployment (Railway / Render)

- **Root Directory:** `backend`
- **Build Command:** `npm ci && npx prisma generate && npm run build`
- **Pre-deploy / Release Command:** `npx prisma migrate deploy`
- **Start Command:** `npm run start`
- **Health Check Path:** `/api/v1/health`

Required environment variables (see `.env.example`):
- `NODE_ENV=production`
- `PORT=4000`
- `DATABASE_URL`
- `FRONTEND_URL` (exact Vercel origin, e.g. `https://shopsphere.vercel.app`)
- `CORS_ORIGINS` (comma-separated allowed origins)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (min 32 random bytes each)
- `COOKIE_DOMAIN` / `COOKIE_SECURE=true` / `COOKIE_SAME_SITE=none` (for cross-domain HTTPS cookies)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

## 4. Frontend Deployment (Vercel)

- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Rewrite:** Handled via `frontend/vercel.json`.

Required environment variables:
- `VITE_API_URL=https://your-backend.up.railway.app/api/v1`
- `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`

## 4b. Alternative: Deploy Both Backend & Frontend on Vercel (+ Supabase)

`backend/api/index.ts` and `backend/vercel.json` allow running the Express API as a Vercel Serverless Function alongside the React frontend (two Vercel projects from the same repo):

1. **Backend Vercel Project (`shopsphere-api`):**
   - Root Directory: `backend`
   - Framework Preset: `Other`
   - Env vars: `NODE_ENV=production`, `DATABASE_URL` (**Supabase Transaction pooler**, port `6543`, `?pgbouncer=true&connection_limit=1`), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (distinct 32+ char strings), `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `FRONTEND_URL`, `CORS_ORIGINS`.
   - Note: Vercel serverless has a 4.5 MB body cap, so image uploads are limited to **4 MB**.
2. **Frontend Vercel Project (`shopsphere`):**
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Env vars: `VITE_API_URL=https://<your-backend-project>.vercel.app/api/v1` (and optional `VITE_STRIPE_PUBLISHABLE_KEY`).
3. **Database Migrations & Seed (run once from local CLI):**
   - Use Supabase's **Session pooler** URI (port `5432`, IPv4-compatible) for `prisma migrate deploy` and `prisma db seed`.
   - Direct `db.<ref>.supabase.co` hosts are IPv6-only and often fail with `P1001` from IPv4 networks.

## 5. Stripe Webhook Setup

1. Create a webhook endpoint in Stripe Dashboard pointing to:
   `https://your-backend.up.railway.app/api/v1/payments/webhook`
2. Subscribe to events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
3. Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET`.
4. Local webhook testing:
   ```bash
   stripe listen --forward-to http://localhost:4000/api/v1/payments/webhook
   ```

## 6. Cloudinary & SMTP Setup

- **Cloudinary:** Copy `Cloud name`, `API Key`, and `API Secret` from your Cloudinary Console dashboard into backend env vars. Uploads validate MIME type and enforce a 5 MB limit.
- **SMTP / Nodemailer:** Use Mailtrap in staging or Resend/SendGrid/Brevo SMTP credentials in production. Verify sender domain SPF/DKIM records.

## 7. CI/CD (GitHub Actions)

`.github/workflows/ci.yml` runs automatically on pushes and PRs:
1. Spins up a PostgreSQL 16 service container.
2. Installs backend dependencies, runs Prisma generation & migrations, TypeScript typecheck, unit & integration tests, and production build.
3. Installs frontend dependencies, runs TypeScript typecheck, Vitest component tests, and Vite production build.
