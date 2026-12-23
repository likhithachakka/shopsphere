import { prisma } from '../config/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { calculateCouponDiscount, calculateOrderTotals, validateCouponEligibility } from './pricing.service';

async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { userId } });
  }
  return cart;
}

async function getOrCreateWishlist(userId: string) {
  let wishlist = await prisma.wishlist.findUnique({ where: { userId } });
  if (!wishlist) {
    wishlist = await prisma.wishlist.create({ data: { userId } });
  }
  return wishlist;
}

export async function getCart(
  userId: string,
  options?: { shippingMethod?: 'STANDARD' | 'EXPRESS'; couponCode?: string | null },
) {
  const cart = await getOrCreateCart(userId);
  const items = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        include: {
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          inventory: true,
        },
      },
      variant: { include: { inventory: true } },
    },
  });

  const formattedItems = items.map((item) => {
    const unitPrice = item.variant?.priceOverride
      ? Number(item.variant.priceOverride)
      : Number(item.product.price);
    const availableStock = item.variant
      ? (item.variant.inventory?.quantity ?? 0)
      : (item.product.inventory.find((i) => i.variantId === null)?.quantity ?? 0);

    return {
      id: item.id,
      productId: item.productId,
      productSlug: item.product.slug,
      productName: item.product.name,
      brand: item.product.brand,
      imageUrl: item.product.images[0]?.url ?? null,
      variantId: item.variantId,
      variantName: item.variant?.name ?? null,
      sku: item.variant?.sku ?? item.product.sku,
      unitPrice,
      quantity: item.quantity,
      lineTotal: Number((unitPrice * item.quantity).toFixed(2)),
      availableStock,
      isAvailable: item.product.isActive && availableStock >= item.quantity,
    };
  });

  const rawSubtotal = formattedItems.reduce((s, i) => s + i.lineTotal, 0);
  let appliedCoupon: { code: string; discountType: string; discountValue: number; discountAmount: number } | null = null;
  let couponError: string | null = null;

  if (options?.couponCode) {
    const code = options.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon) {
      couponError = 'Coupon code not found.';
    } else {
      const userUsageCount = await prisma.couponUsage.count({
        where: { couponId: coupon.id, userId },
      });
      const check = validateCouponEligibility(
        {
          discountType: coupon.discountType,
          discountValue: Number(coupon.discountValue),
          minOrderAmount: coupon.minOrderAmount ? Number(coupon.minOrderAmount) : null,
          maxDiscountAmount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
          usageLimit: coupon.usageLimit,
          usageCount: coupon.usageCount,
          perUserLimit: coupon.perUserLimit,
          userUsageCount,
          startsAt: coupon.startsAt,
          expiresAt: coupon.expiresAt,
          isActive: coupon.isActive,
        },
        rawSubtotal,
      );
      if (!check.valid) {
        couponError = check.reason ?? 'Coupon is not eligible.';
      } else {
        const discountAmount = calculateCouponDiscount(
          coupon.discountType,
          Number(coupon.discountValue),
          rawSubtotal,
          coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
        );
        appliedCoupon = {
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue: Number(coupon.discountValue),
          discountAmount,
        };
      }
    }
  }

  const totals = calculateOrderTotals({
    items: formattedItems.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity })),
    shippingMethod: options?.shippingMethod ?? 'STANDARD',
    discountAmount: appliedCoupon?.discountAmount ?? 0,
  });

  return {
    id: cart.id,
    items: formattedItems,
    itemCount: formattedItems.reduce((sum, i) => sum + i.quantity, 0),
    shippingMethod: options?.shippingMethod ?? 'STANDARD',
    appliedCoupon,
    couponError,
    ...totals,
  };
}

export async function addToCart(
  userId: string,
  input: { productId: string; variantId?: string | null; quantity: number },
) {
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    include: { variants: { include: { inventory: true } }, inventory: true },
  });
  if (!product || !product.isActive) {
    throw NotFoundError('Product not found or unavailable');
  }

  let resolvedVariantId: string | null = input.variantId ?? null;
  if (product.variants.length > 0 && !resolvedVariantId) {
    resolvedVariantId = product.variants[0].id;
  }

  let availableStock = 0;
  if (resolvedVariantId) {
    const variant = product.variants.find((v) => v.id === resolvedVariantId && v.isActive);
    if (!variant) throw BadRequestError('Selected product variant is unavailable');
    availableStock = variant.inventory?.quantity ?? 0;
  } else {
    availableStock = product.inventory.find((i) => i.variantId === null)?.quantity ?? 0;
  }

  const cart = await getOrCreateCart(userId);
  const existing = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, productId: product.id, variantId: resolvedVariantId },
  });

  const nextQty = (existing?.quantity ?? 0) + input.quantity;
  if (nextQty > availableStock) {
    throw ConflictError(
      availableStock === 0
        ? 'This item is currently out of stock.'
        : `Only ${availableStock} unit(s) available in stock.`,
      'INSUFFICIENT_STOCK',
    );
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQty },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        variantId: resolvedVariantId,
        quantity: input.quantity,
      },
    });
  }

  return getCart(userId);
}

export async function updateCartItem(userId: string, itemId: string, quantity: number) {
  const cart = await getOrCreateCart(userId);
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    include: {
      product: { include: { inventory: true } },
      variant: { include: { inventory: true } },
    },
  });
  if (!item) throw NotFoundError('Cart item not found');

  const availableStock = item.variant
    ? (item.variant.inventory?.quantity ?? 0)
    : (item.product.inventory.find((i) => i.variantId === null)?.quantity ?? 0);

  if (quantity > availableStock) {
    throw ConflictError(`Only ${availableStock} unit(s) available in stock.`, 'INSUFFICIENT_STOCK');
  }

  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return getCart(userId);
}

export async function removeCartItem(userId: string, itemId: string) {
  const cart = await getOrCreateCart(userId);
  const deleted = await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
  if (deleted.count === 0) throw NotFoundError('Cart item not found');
  return getCart(userId);
}

export async function clearCart(userId: string) {
  const cart = await getOrCreateCart(userId);
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  return getCart(userId);
}

// ============================================================================
// WISHLIST
// ============================================================================

export async function getWishlist(userId: string) {
  const wishlist = await getOrCreateWishlist(userId);
  const items = await prisma.wishlistItem.findMany({
    where: { wishlistId: wishlist.id },
    orderBy: { createdAt: 'desc' },
    include: {
      product: {
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          inventory: true,
        },
      },
    },
  });

  return items.map((item) => {
    const totalStock = item.product.inventory.reduce((s, i) => s + i.quantity, 0);
    return {
      id: item.id,
      productId: item.productId,
      slug: item.product.slug,
      name: item.product.name,
      brand: item.product.brand,
      category: item.product.category.name,
      price: Number(item.product.price),
      compareAtPrice: item.product.compareAtPrice ? Number(item.product.compareAtPrice) : null,
      imageUrl: item.product.images[0]?.url ?? null,
      averageRating: Number(item.product.averageRating),
      inStock: totalStock > 0,
      createdAt: item.createdAt,
    };
  });
}

export async function addToWishlist(userId: string, productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || !product.isActive) throw NotFoundError('Product not found');

  const wishlist = await getOrCreateWishlist(userId);
  await prisma.wishlistItem.upsert({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
    update: {},
    create: { wishlistId: wishlist.id, productId },
  });
  return getWishlist(userId);
}

export async function removeFromWishlist(userId: string, productId: string) {
  const wishlist = await getOrCreateWishlist(userId);
  await prisma.wishlistItem.deleteMany({ where: { wishlistId: wishlist.id, productId } });
  return getWishlist(userId);
}

export async function moveWishlistItemToCart(userId: string, productId: string) {
  await addToCart(userId, { productId, quantity: 1 });
  await removeFromWishlist(userId, productId);
  const [wishlist, cart] = await Promise.all([getWishlist(userId), getCart(userId)]);
  return { wishlist, cart };
}
