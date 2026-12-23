# ShopSphere — Database Schema

PostgreSQL 16 managed via Prisma ORM with UUID primary keys, foreign key constraints, `NUMERIC(12,2)` money fields, unique indexes, and timestamps across all tables.

## Entity-Relationship Diagram

```mermaid
erDiagram
  User ||--o{ Address : has
  User ||--o| Cart : owns
  User ||--o| Wishlist : owns
  User ||--o{ Order : places
  User ||--o{ Review : writes
  User ||--o{ CouponUsage : redeems
  User ||--o{ Notification : receives

  Category ||--o{ Category : parent_of
  Category ||--o{ Product : contains

  Product ||--o{ ProductImage : displays
  Product ||--o{ ProductVariant : offers
  Product ||--o| Inventory : tracks
  Product ||--o{ Review : receives
  Product ||--o{ CartItem : referenced_in
  Product ||--o{ WishlistItem : saved_in
  Product ||--o{ OrderItem : purchased_in

  ProductVariant ||--o| Inventory : tracks
  ProductVariant ||--o{ CartItem : selected_in
  ProductVariant ||--o{ OrderItem : purchased_as

  Cart ||--o{ CartItem : contains
  Wishlist ||--o{ WishlistItem : contains

  Order ||--o{ OrderItem : includes
  Order ||--o{ Payment : settles
  Order ||--o| CouponUsage : applies
  Order }o--|| Address : ships_to

  Coupon ||--o{ CouponUsage : tracks
  Coupon ||--o{ Order : discounts
```

## Core Entities (18 Normalized Models)

1. **`User`**: Account credentials, `role` (`CUSTOMER` | `ADMIN`), `isEmailVerified`, hashed verification/reset tokens, `isActive`, `lastLoginAt`.
2. **`Address`**: Shipping/billing addresses per user with `isDefault` flag.
3. **`Category`**: Hierarchical product categories (`parentId` self-relation), unique `slug`, display image, `isActive`.
4. **`Product`**: Title, unique `slug`, `sku`, `description`, `shortDescription`, `price`, `compareAtPrice`, `brand`, `isFeatured`, `isTrending`, `isNewArrival`, `isActive`, cached aggregates (`averageRating`, `reviewCount`, `salesCount`).
5. **`ProductImage`**: Ordered gallery URLs, `altText`, `isPrimary`, optional `cloudinaryPublicId`.
6. **`ProductVariant`**: Size/color/option variants with unique `sku`, `priceOverride`, `attributes` JSON.
7. **`Inventory`**: Normalized stock tracking (`quantity`, `reservedQuantity`, `lowStockThreshold`) uniquely bound to `(productId, variantId)` or product-level stock.
8. **`Cart`** & **`CartItem`**: Persistent server-side cart bound to user, unique `(cartId, productId, variantId)`.
9. **`Wishlist`** & **`WishlistItem`**: Saved products per user, unique `(wishlistId, productId)`.
10. **`Order`**: Immutable `orderNumber`, `status` enum, `paymentStatus` enum, shipping method/address snapshot, `subtotal`, `discountAmount`, `shippingCost`, `taxAmount`, `totalAmount`, optional `couponId`/`couponCode`, `trackingNumber`, lifecycle timestamps.
11. **`OrderItem`**: Product/variant snapshot (`productName`, `variantLabel`, `sku`, `unitPrice`, `quantity`, `totalPrice`, `imageUrl`).
12. **`Payment`**: Provider (`STRIPE`), unique `stripePaymentIntentId`, `amount`, `currency`, `status`, `failureReason`, `metadata`, `paidAt`.
13. **`Review`**: 1–5 `rating`, `title`, `comment`, `isVerifiedPurchase`, unique `(userId, productId)`.
14. **`Coupon`**: Unique uppercase `code`, `discountType` (`PERCENTAGE` | `FIXED`), `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `usageLimit`, `usageCount`, `perUserLimit`, `startsAt`, `expiresAt`, `isActive`.
15. **`CouponUsage`**: Audit table preventing over-redemption (`userId`, `couponId`, unique `orderId`).
16. **`Notification`**: In-app notifications for order lifecycle, low stock alerts, and account events.

## Indexing Strategy

- `User(email)` unique index, `User(role)` index.
- `Product(slug)` unique, `Product(sku)` unique, `Product(categoryId, isActive)`, `Product(isFeatured)`, `Product(isTrending)`, `Product(price)`, `Product(averageRating)`, `Product(salesCount)`.
- `Order(orderNumber)` unique, `Order(userId, createdAt)`, `Order(status, createdAt)`.
- `Payment(stripePaymentIntentId)` unique, `Payment(orderId)`.
- `Coupon(code)` unique, `Coupon(isActive, expiresAt)`.
- `Review(productId, createdAt)`, `Review(userId, productId)` unique.
- `Inventory(productId)`, `Inventory(quantity)`.

## Transaction Guarantees

Order creation and inventory updates run inside `prisma.$transaction`:
1. Re-fetch cart items, product prices, and variant overrides from PostgreSQL.
2. Validate coupon eligibility and atomically increment `Coupon.usageCount` where `usageLimit IS NULL OR usageCount < usageLimit`.
3. Atomically decrement `Inventory.quantity` using conditional `updateMany` (`quantity >= item.quantity`), throwing `409 Conflict` if any row fails to update.
4. Create `Order`, `OrderItem[]`, `Payment`, `CouponUsage`, `Notification`, and clear `CartItem[]`.
5. On cancellation or refund of an order whose inventory was decremented, atomically restore `Inventory.quantity` and transition order status.
