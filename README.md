# ShopSphere — Smart E-commerce Platform

> **Discover. Shop. Experience.**

[![ShopSphere CI](https://github.com/likhithachakka/shopsphere/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/likhithachakka/shopsphere/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)

> **Live Demo:** [https://shopsphere-sigma-peach.vercel.app](https://shopsphere-sigma-peach.vercel.app)  
> **Live API Health:** [https://shopsphere-jrqi.vercel.app/api/v1/health](https://shopsphere-jrqi.vercel.app/api/v1/health)

ShopSphere is a full-stack, production-structured e-commerce platform built with **React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix primitives), Express.js, Prisma ORM, PostgreSQL 16, Stripe, Cloudinary, and Nodemailer**.

---

## Screenshots

| Storefront Homepage | Product Catalog & Filters |
| :---: | :---: |
| ![ShopSphere Homepage](docs/screenshots/homepage.png) | ![ShopSphere Catalog](docs/screenshots/shop-catalog.png) |

| Product Detail Page | Admin Products & Inventory |
| :---: | :---: |
| ![ShopSphere Product Detail](docs/screenshots/product-detail.png) | ![ShopSphere Admin Products](docs/screenshots/admin-products.png) |

---

## Key Features

- **Editorial Customer Storefront:** Curated hero banner, department gallery, featured/trending/new-arrival carousels, newsletter subscription, and responsive mobile drawer.
- **Catalog, Search & Filtering:** Full-text product search, category/brand/price/rating filters, popularity/price/rating sorting, pagination, variants, and related products.
- **Secure Authentication & RBAC:** Registration, login, logout, silent refresh token rotation, email verification, forgot/reset password, `bcryptjs` hashing, HTTP-only cookies, CSRF origin protection, rate limiting, and `CUSTOMER`/`ADMIN` access control.
- **Shopping Cart & Wishlist:** Persistent PostgreSQL-backed cart and wishlist, server-validated stock checks, live subtotal/discount/shipping/tax calculations, and one-click move-to-cart.
- **Checkout & Stripe Integration:** Stepped checkout workflow with address book management, shipping options, coupon validation, atomic inventory reservation, genuine **Stripe PaymentIntents + raw-body HMAC webhook verification**, and order confirmation emails. *(Never fakes payments — cleanly surfaces missing env vars when Stripe keys are unset.)*
- **Order Lifecycle & Inventory Safety:** Order history, status tracking, customer cancellation with atomic stock restoration, and admin order fulfillment updates inside Prisma `$transaction`.
- **Verified Reviews & Ratings:** 1–5 star ratings with distribution histogram, verified-purchase gating, edit/delete ownership checks, and live rating aggregation.
- **Admin Console & Analytics:** Live PostgreSQL KPI cards, Recharts revenue & category performance charts, low-stock alerts, product/category/variant CRUD, Cloudinary image upload endpoint, customer status management, and coupon CRUD.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Radix UI (shadcn/ui patterns), React Router v6, TanStack Query v5, React Hook Form, Zod, Lucide React, Recharts, Stripe.js, Sonner |
| **Backend** | Node.js 22, Express 4, TypeScript, Prisma ORM 6, PostgreSQL 16, `jsonwebtoken`, `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Multer |
| **Integrations** | Stripe (Payment Intents & Webhooks), Cloudinary (Image uploads), Nodemailer (SMTP transactional email) |
| **Testing** | Vitest, Supertest, Playwright |
| **DevOps** | Docker, Docker Compose, GitHub Actions CI, Vercel (Frontend), Railway/Render (Backend) |

---

## Project Structure

```
shopsphere/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma        # 19 normalized PostgreSQL models
│   │   └── seed.ts              # Idempotent catalog, orders, reviews & coupons
│   ├── src/
│   │   ├── config/              # Zod env config, Prisma singleton, integration clients
│   │   ├── emails/              # Nodemailer HTML templates
│   │   ├── middleware/          # Auth, RBAC, Zod validation, CSRF, rate limits, error handler
│   │   ├── routes/              # REST API routes (/api/v1/*)
│   │   ├── services/            # Business logic & database transactions
│   │   ├── types/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   └── Dockerfile
├── frontend/
│   ├── public/images/           # Generated editorial studio photography
│   ├── src/
│   │   ├── components/          # ui/, product/, cart/, common/
│   │   ├── context/             # AuthContext
│   │   ├── hooks/               # TanStack Query hooks
│   │   ├── layouts/             # StorefrontLayout, AdminLayout
│   │   ├── pages/               # storefront/, auth/, account/, admin/
│   │   ├── services/            # Typed API client with silent refresh
│   │   ├── types/
│   │   └── utils/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vercel.json
├── tests/e2e/                   # Playwright E2E specs
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   └── DEPLOYMENT.md
├── .github/workflows/ci.yml
├── .env.example
├── docker-compose.yml
└── package.json
```

---

## Quick Start (Local Development)

### 1. Start PostgreSQL
```bash
cp .env.example backend/.env
docker compose up -d postgres
```

### 2. Backend Setup
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev
```
API starts at `http://localhost:4000/api/v1`. Health check: `GET /api/v1/health`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Storefront starts at `http://localhost:5173`.

### Seeded Accounts
- **Admin:** `admin@shopsphere.dev` / `Admin@ShopSphere2026!`
- **Customer:** `customer@shopsphere.dev` / `Customer@ShopSphere2026!`
- **Coupons:** `WELCOME10` (10% off $50+), `SPRING20` (20% off $250+), `SAVE30` ($30 off $150+)

---

## Testing

```bash
# Backend unit + integration tests (runs against shopsphere_test)
npm run test:backend

# Typecheck & production builds
npm run typecheck
npm run build

# Playwright E2E tests (with backend + frontend running)
npx playwright test
```

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & ERD](docs/DATABASE_SCHEMA.md)
- [REST API Reference](docs/API_DOCUMENTATION.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Security Policy & Audit Notes](SECURITY.md)

## Known External Dependencies (Unconfigured by Default)

To avoid exposing or fabricating credentials, the following integrations require your own keys in `.env`:
- **Stripe:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `VITE_STRIPE_PUBLISHABLE_KEY`
- **Cloudinary:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **SMTP / Nodemailer:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
