import { DiscountType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { calculateCouponDiscount, validateCouponEligibility } from './pricing.service';

export async function validateCouponForUser(userId: string, code: string, providedSubtotal?: number) {
  const normalized = code.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
  if (!coupon) {
    throw NotFoundError('Coupon code not found');
  }

  let subtotal = providedSubtotal;
  if (subtotal === undefined) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { items: { include: { product: true, variant: true } } },
    });
    subtotal = (cart?.items ?? []).reduce((sum, item) => {
      const price = item.variant?.priceOverride
        ? Number(item.variant.priceOverride)
        : Number(item.product.price);
      return sum + price * item.quantity;
    }, 0);
  }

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
    subtotal,
  );

  if (!check.valid) {
    throw BadRequestError(check.reason ?? 'Coupon is not eligible', 'COUPON_INVALID');
  }

  const discountAmount = calculateCouponDiscount(
    coupon.discountType,
    Number(coupon.discountValue),
    subtotal,
    coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
  );

  return {
    id: coupon.id,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: Number(coupon.discountValue),
    discountAmount,
    minOrderAmount: coupon.minOrderAmount ? Number(coupon.minOrderAmount) : null,
    maxDiscountAmount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
  };
}

export async function listAllCoupons() {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  return coupons.map((c) => ({
    ...c,
    discountValue: Number(c.discountValue),
    minOrderAmount: c.minOrderAmount ? Number(c.minOrderAmount) : null,
    maxDiscountAmount: c.maxDiscountAmount ? Number(c.maxDiscountAmount) : null,
  }));
}

export async function createCoupon(input: {
  code: string;
  description?: string | null;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  perUserLimit?: number;
  startsAt?: string;
  expiresAt?: string | null;
  isActive?: boolean;
}) {
  if (input.discountType === DiscountType.PERCENTAGE && input.discountValue > 95) {
    throw BadRequestError('Percentage discount cannot exceed 95%');
  }

  const created = await prisma.coupon.create({
    data: {
      code: input.code.toUpperCase(),
      description: input.description ?? null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minOrderAmount: input.minOrderAmount ?? null,
      maxDiscountAmount: input.maxDiscountAmount ?? null,
      usageLimit: input.usageLimit ?? null,
      perUserLimit: input.perUserLimit ?? 1,
      startsAt: input.startsAt ? new Date(input.startsAt) : new Date(),
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      isActive: input.isActive ?? true,
    },
  });

  return {
    ...created,
    discountValue: Number(created.discountValue),
    minOrderAmount: created.minOrderAmount ? Number(created.minOrderAmount) : null,
    maxDiscountAmount: created.maxDiscountAmount ? Number(created.maxDiscountAmount) : null,
  };
}

export async function updateCoupon(
  id: string,
  input: Partial<{
    code: string;
    description: string | null;
    discountType: DiscountType;
    discountValue: number;
    minOrderAmount: number | null;
    maxDiscountAmount: number | null;
    usageLimit: number | null;
    perUserLimit: number;
    startsAt: string;
    expiresAt: string | null;
    isActive: boolean;
  }>,
) {
  const updated = await prisma.coupon.update({
    where: { id },
    data: {
      ...input,
      ...(input.code ? { code: input.code.toUpperCase() } : {}),
      ...(input.startsAt ? { startsAt: new Date(input.startsAt) } : {}),
      ...(input.expiresAt !== undefined
        ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
        : {}),
    },
  });
  return {
    ...updated,
    discountValue: Number(updated.discountValue),
    minOrderAmount: updated.minOrderAmount ? Number(updated.minOrderAmount) : null,
    maxDiscountAmount: updated.maxDiscountAmount ? Number(updated.maxDiscountAmount) : null,
  };
}

export async function deleteCoupon(id: string) {
  await prisma.coupon.delete({ where: { id } });
}
