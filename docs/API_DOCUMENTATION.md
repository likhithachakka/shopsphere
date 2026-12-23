# ShopSphere — REST API Documentation

Base URL: `/api/v1`

All responses follow a consistent envelope:

```json
{
  "success": true,
  "message": "Optional message",
  "data": {},
  "meta": { "page": 1, "limit": 12, "total": 48, "totalPages": 4 }
}
```

Errors return:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "email", "message": "Invalid email address" }]
}
```

---

## Health & System
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | API and PostgreSQL connectivity status |

## Authentication (`/auth`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public (rate limited) | Register customer account and issue verification token |
| POST | `/auth/login` | Public (rate limited) | Authenticate and set HTTP-only access & refresh cookies |
| POST | `/auth/logout` | Public | Clear authentication cookies |
| POST | `/auth/refresh` | Refresh cookie | Rotate access & refresh tokens |
| GET | `/auth/me` | Auth | Get current authenticated user profile |
| PATCH | `/auth/profile` | Auth | Update name, phone |
| PATCH | `/auth/change-password` | Auth | Update password with current password check |
| POST | `/auth/verify-email` | Public | Verify email using token |
| POST | `/auth/resend-verification` | Auth | Re-send verification email |
| POST | `/auth/forgot-password` | Public (rate limited) | Request password reset token |
| POST | `/auth/reset-password` | Public (rate limited) | Reset password using token |

## Addresses (`/addresses`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/addresses` | Auth | List user shipping addresses |
| POST | `/addresses` | Auth | Create shipping address |
| PATCH | `/addresses/:id` | Auth (owner) | Update shipping address |
| DELETE | `/addresses/:id` | Auth (owner) | Delete shipping address |
| PATCH | `/addresses/:id/default` | Auth (owner) | Mark address as default |

## Categories (`/categories`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/categories` | Public | List active categories with product counts |
| GET | `/categories/:slug` | Public | Get category by slug |
| POST | `/categories` | Admin | Create category |
| PATCH | `/categories/:id` | Admin | Update category |
| DELETE | `/categories/:id` | Admin | Delete category (if empty) |

## Products (`/products`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/products` | Public | List/search/filter/sort/paginate products (`q`, `category`, `minPrice`, `maxPrice`, `minRating`, `featured`, `trending`, `newArrival`, `inStock`, `sort`, `page`, `limit`) |
| GET | `/products/brands` | Public | List available distinct brands |
| GET | `/products/:slug` | Public | Get full product details, variants, images, inventory, related products |
| POST | `/products` | Admin | Create product with images, variants, and inventory |
| PATCH | `/products/:id` | Admin | Update product details, pricing, flags, variants, stock |
| DELETE | `/products/:id` | Admin | Soft-delete (deactivate) or delete product |
| PATCH | `/products/:id/inventory` | Admin | Adjust stock quantity / low stock threshold |

## Uploads (`/uploads`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/uploads/status` | Admin | Check Cloudinary configuration status |
| POST | `/uploads/image` | Admin | Upload validated product image to Cloudinary (returns `503` if unconfigured) |

## Cart (`/cart`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/cart` | Auth | Get persisted cart with live DB prices, stock validation, and totals |
| POST | `/cart/items` | Auth | Add product/variant to cart with stock check |
| PATCH | `/cart/items/:itemId` | Auth | Update item quantity with stock check |
| DELETE | `/cart/items/:itemId` | Auth | Remove item from cart |
| DELETE | `/cart` | Auth | Clear cart |
| POST | `/cart/preview` | Auth | Preview cart total with shipping method & optional coupon code |

## Wishlist (`/wishlist`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/wishlist` | Auth | List saved wishlist items |
| POST | `/wishlist/items` | Auth | Add product to wishlist |
| DELETE | `/wishlist/items/:productId` | Auth | Remove product from wishlist |
| POST | `/wishlist/items/:productId/move-to-cart` | Auth | Move wishlist item into cart |

## Coupons (`/coupons`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/coupons/validate` | Auth | Validate coupon code against current cart subtotal |
| GET | `/coupons` | Admin | List all coupons and usage counts |
| POST | `/coupons` | Admin | Create coupon |
| PATCH | `/coupons/:id` | Admin | Update coupon or toggle `isActive` |
| DELETE | `/coupons/:id` | Admin | Delete coupon |

## Payments & Checkout (`/payments`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/payments/config` | Public | Return Stripe publishable key and configuration status |
| POST | `/payments/create-intent` | Auth | Validate cart/address/shipping/coupon, reserve pending order, create Stripe PaymentIntent (`503` if Stripe unconfigured) |
| POST | `/payments/webhook` | Stripe Signature | Verified Stripe webhook handler (`payment_intent.succeeded`, `payment_intent.payment_failed`) |

## Orders (`/orders`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/orders` | Auth | List current user's orders (paginated) |
| GET | `/orders/:id` | Auth (owner or Admin) | Get order detail, items, payment status, timeline |
| POST | `/orders/:id/cancel` | Auth (owner or Admin) | Cancel eligible order (`PENDING`/`CONFIRMED`) and restore stock |
| GET | `/orders/admin/all` | Admin | Search, filter, paginate all orders |
| PATCH | `/orders/admin/:id/status` | Admin | Transition order status, set tracking number, restore stock on refund/cancel |

## Reviews (`/reviews`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/products/:productId/reviews` | Public | Paginated reviews + star distribution histogram |
| POST | `/products/:productId/reviews` | Auth (verified buyer) | Submit review (1–5 rating, verified purchase check) |
| PATCH | `/reviews/:id` | Auth (owner) | Edit own review |
| DELETE | `/reviews/:id` | Auth (owner or Admin) | Delete review and recompute product rating |

## Newsletter & Notifications
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/newsletter/subscribe` | Public | Subscribe email to newsletter |
| GET | `/notifications` | Auth | List user notifications |
| PATCH | `/notifications/:id/read` | Auth | Mark notification as read |
| PATCH | `/notifications/read-all` | Auth | Mark all notifications as read |

## Admin Dashboard & Users (`/admin`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/overview` | Admin | Real DB KPIs: total revenue, orders, customers, products, pending orders, low-stock count |
| GET | `/admin/analytics` | Admin | Revenue series, order trends, best-selling products, category performance, recent orders |
| GET | `/admin/users` | Admin | Search/filter customers with order counts and total spend |
| GET | `/admin/users/:id` | Admin | Customer detail and order history |
| PATCH | `/admin/users/:id/status` | Admin | Activate or suspend customer account |
| GET | `/admin/products` | Admin | Full product listing including inactive/draft and inventory levels |
