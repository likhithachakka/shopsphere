# Security Policy & Architecture

## Security Controls Implemented

- **Authentication & Sessions**
  - Passwords hashed with `bcryptjs` (cost factor 12).
  - Short-lived JWT access tokens (`15m`) and rotating refresh tokens (`7d`) stored strictly in `HttpOnly`, `SameSite` cookies.
  - Refresh token hashes persisted as SHA-256 in PostgreSQL; logout **revokes** the token hash in DB and clears cookies with matching attributes.
  - Password change and password reset invalidate existing refresh tokens.
  - Separate `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` enforced at startup via Zod refinement.
  - Production guards enforce `COOKIE_SECURE=true` when `COOKIE_SAME_SITE=none`.
- **Authorization (RBAC & IDOR Protection)**
  - Server-side `requireAuth` and `requireRole('ADMIN')` protect administrative endpoints.
  - Ownership checks enforced across addresses, cart, wishlist, orders, notifications, and reviews.
- **Input / Output Safety**
  - Strict Zod schemas validate bodies, params, and query strings.
  - Prisma ORM parameterized queries prevent SQL injection.
  - HTML escaping (`escapeHtml`) protects all Nodemailer email templates against HTML injection.
  - Helmet sets secure HTTP headers; custom `X-Request-Id` correlation IDs aid audit trails.
- **CSRF & Rate Limiting**
  - Origin validation middleware (`csrfOriginCheck`) protects cookie-authenticated state-changing endpoints (Stripe webhook exempt via HMAC verification).
  - Global API limiter + stricter auth rate limiter (`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`).
- **Financial & Inventory Integrity**
  - All prices, discounts, shipping, and taxes are recomputed server-side inside `prisma.$transaction`.
  - Stripe webhook verifies HMAC signatures against raw body, checks cent-level `amount_received` and `currency`, and handles duplicate/late events idempotently.
  - Order cancellation / payment failure atomically restores both `Inventory.quantity` and `Coupon.usageCount`.
  - Card numbers and CVVs are never stored on ShopSphere servers.
- **Uploads**
  - Multer memory storage enforces JPEG/PNG/WebP allowlist and a 5 MB max limit before streaming to Cloudinary.

## Known Dependency Notes

Running `npm audit --omit=dev` flags major-version upgrades only (no zero-cost patch upgrades available without breaking APIs):
- `prisma` (`6.x` → `8.0.0-rc.46`): Kept on stable `6.16.2` intentionally; prerelease RC is not recommended for production.
- `zod` (`3.x` → `4.x`), `react-router-dom` (`6.x` → `7.x`), `nodemailer` (`6.x` → `11.x`): Planned as scoped major-version migrations in a follow-up PR with full regression testing. Collection inputs in Zod schemas are already length-bounded (`.max(...)`) to mitigate oversized payload DoS.

## Reporting a Vulnerability

Please open a private security advisory on GitHub or email the maintainer rather than posting exploit details publicly. Never commit `.env` files or API keys.
