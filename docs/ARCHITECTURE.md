# ShopSphere — System Architecture

> **Tagline:** Discover. Shop. Experience.

## 1. Architectural Overview

ShopSphere is designed as a **modular monolith** separating a modern React SPA frontend from a layered Express + TypeScript REST API backend backed by PostgreSQL via Prisma ORM. This architecture avoids premature microservice overhead while preserving clear boundaries between presentation, API routing, business logic, and persistence.

```mermaid
flowchart LR
  subgraph Client["Client (Browser / Mobile)"]
    FE["React 18 + TypeScript + Vite\nTailwind CSS + shadcn/ui\nTanStack Query + React Hook Form + Zod"]
  end

  subgraph API["Backend API (Node.js + Express + TypeScript)"]
    MW["Middleware Layer\nHelmet · CORS · Rate Limit · Auth/RBAC · Zod · Error Handler"]
    RT["Routes (/api/v1/*)"]
    CT["Controllers"]
    SV["Services (Business Logic & Transactions)"]
    RP["Repositories (Prisma Queries)"]
    EM["Email Templates (Nodemailer)"]
  end

  subgraph Data["Data Layer"]
    PG[("PostgreSQL 16\nPrisma ORM")]
  end

  subgraph External["External Integrations"]
    ST["Stripe API\nPayment Intents & Webhooks"]
    CL["Cloudinary\nImage CDN & Uploads"]
    SM["SMTP / Nodemailer\nTransactional Emails"]
  end

  FE -- "HTTPS REST + HTTP-Only Cookies" --> MW
  MW --> RT --> CT --> SV
  SV --> RP --> PG
  SV --> EM --> SM
  SV --> ST
  ST -- "Signed Webhook POST" --> RT
  SV --> CL
```

## 2. Layer Responsibilities (Backend)

| Layer | Directory | Responsibility |
| --- | --- | --- |
| Configuration | `backend/src/config/` | Environment validation (Zod), Prisma client singleton, Stripe/Cloudinary/Mailer initialization |
| Routes | `backend/src/routes/` | Endpoint registration, middleware attachment, webhook raw-body handling |
| Middleware | `backend/src/middleware/` | Authentication (JWT cookie verify), RBAC (`ADMIN`/`CUSTOMER`), CSRF origin check, Zod validation, rate limiting, Multer upload validation, centralized error handler |
| Validators | `backend/src/validators/` | Strict Zod schemas for all request bodies, params, and query strings |
| Controllers | `backend/src/controllers/` | Thin HTTP adapters translating `Request`/`Response` and calling services |
| Services | `backend/src/services/` | Core domain logic, server-side price/tax/shipping/discount computation, stock reservation transactions, Stripe webhook verification |
| Repositories | `backend/src/repositories/` | Encapsulated Prisma database queries and reusable select/include projections |
| Emails | `backend/src/emails/` | Responsive HTML transactional email templates (verification, password reset, order confirmation, order status updates) |
| Utilities | `backend/src/utils/` | Custom `AppError` hierarchy, JWT signing/verification, password hashing (`bcryptjs`), slug generation, pagination helpers, structured logger |

## 3. Frontend Architecture

| Layer | Directory | Responsibility |
| --- | --- | --- |
| Routes | `frontend/src/routes/` | React Router configuration, lazy-loaded route chunks, `ProtectedRoute` and `AdminRoute` guards |
| Layouts | `frontend/src/layouts/` | `StorefrontLayout` (navbar, search, cart drawer, footer), `AuthLayout`, `AdminLayout` (sidebar, header, breadcrumbs) |
| Pages | `frontend/src/pages/` | Page-level modules split by domain (`storefront`, `auth`, `account`, `admin`) |
| Components | `frontend/src/components/` | `ui/` (shadcn-compatible Radix primitives), `storefront/`, `product/`, `cart/`, `checkout/`, `admin/`, `common/` |
| Services | `frontend/src/services/` | Typed Axios/Fetch API client with `credentials: 'include'`, refresh handling, and domain API modules |
| Context | `frontend/src/context/` | Auth session state (hydrated from `/api/v1/auth/me`) and Cart drawer UI state |
| Hooks | `frontend/src/hooks/` | TanStack Query hooks for products, categories, cart, wishlist, orders, reviews, coupons, admin analytics |
| Validations | `frontend/src/validations/` | Zod schemas shared conceptually with backend rules for React Hook Form |

## 4. Security Architecture

- **Authentication:** Short-lived JWT access token (`15m`) + rotating JWT refresh token (`7d`) stored exclusively in `HttpOnly`, `SameSite=Lax` (or `None` + `Secure` in cross-site production HTTPS) cookies. Passwords hashed with `bcryptjs` (cost 12).
- **Email verification & Password reset:** Cryptographically random 32-byte tokens stored as SHA-256 hashes in the database with expiry timestamps.
- **Authorization (RBAC):** Server-side middleware enforces `requireAuth` and `requireRole('ADMIN')`. Ownership checks prevent IDOR across addresses, cart, wishlist, orders, and reviews.
- **CSRF Protection:** Custom Origin/Referer validation middleware on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) excluding Stripe webhook endpoint.
- **Rate Limiting:** Global API limiter plus stricter limiter on `/auth/*` login/register/forgot-password endpoints.
- **Input & Output Safety:** Zod validation on every mutation and query; parameterized queries via Prisma prevent SQL injection; Helmet sets secure HTTP headers; structured error handler strips stack traces and secrets in production.
- **Financial Integrity:** All prices, subtotals, coupon discounts, shipping costs, and taxes are calculated strictly on the server inside database transactions. Stripe webhooks are verified via `stripe.webhooks.constructEvent` against the raw request body. Idempotency keys (`paymentIntentId` unique constraint) prevent duplicate orders or double payments.
- **File Uploads:** Multer memory storage with strict MIME type allowlist (`image/jpeg`, `image/png`, `image/webp`) and 5 MB max size before streaming to Cloudinary.

## 5. Graceful External Integration Strategy

Never fake external success states:
- **Stripe:** Requires `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and frontend `VITE_STRIPE_PUBLISHABLE_KEY`. If unconfigured, `/api/v1/payments/config` reports `configured: false` and payment intent creation returns `503 Service Unavailable` with clear configuration instructions.
- **Cloudinary:** Requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. If unconfigured, image upload endpoint returns `503 Service Unavailable` while allowing direct curated/https image URLs.
- **Nodemailer:** Requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. If unconfigured, email sending logs structured warnings with delivery status `skipped_unconfigured` without exposing secrets.

## 6. Key Design Decisions

1. **Decimal Money Representation:** All monetary columns use PostgreSQL `NUMERIC(12, 2)` via Prisma `Decimal`, converted cleanly to exact integer cents when communicating with Stripe and formatted safely on the client.
2. **Separate Inventory Table:** `Inventory` is normalized per product (and optional variant) with `quantity`, `reservedQuantity`, and `lowStockThreshold`, supporting atomic conditional decrements inside Prisma `$transaction`.
3. **Immutable Order Snapshots:** `OrderItem` snapshots `productName`, `variantLabel`, `sku`, and `unitPrice` at purchase time so historical receipts remain accurate if a product is later edited or removed.
4. **Verified Purchase Reviews:** Submitting a review checks that the user has a `DELIVERED` or `CONFIRMED`/`PROCESSING`/`SHIPPED` paid order containing the product before marking `isVerifiedPurchase: true` (enforced server-side to require a paid non-cancelled order for verified reviews).
5. **Single Monorepo Folder:** Keeping `backend/`, `frontend/`, `tests/e2e/`, and `docs/` together simplifies Docker Compose, GitHub Actions CI, and portfolio review.
