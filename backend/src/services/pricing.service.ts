import { DiscountType } from '@prisma/client';
import { roundMoney } from '../utils/helpers';

export const FREE_SHIPPING_THRESHOLD = 150;
export const STANDARD_SHIPPING_RATE = 12;
export const EXPRESS_SHIPPING_RATE = 24;
export const TAX_RATE = 0.08;

export interface CouponCandidate {
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usageCount: number;
  perUserLimit: number;
  userUsageCount?: number;
  startsAt: Date;
  expiresAt: Date | null;
  isActive: boolean;
}

export function validateCouponEligibility(
  coupon: CouponCandidate,
  subtotal: number,
  now = new Date(),
): { valid: boolean; reason?: string } {
  if (!coupon.isActive) {
    return { valid: false, reason: 'This coupon is no longer active.' };
  }
  if (coupon.startsAt > now) {
    return { valid: false, reason: 'This coupon is not active yet.' };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false, reason: 'This coupon has expired.' };
  }
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    return { valid: false, reason: 'This coupon has reached its maximum usage limit.' };
  }
  if (
    coupon.userUsageCount !== undefined &&
    coupon.userUsageCount >= coupon.perUserLimit
  ) {
    return { valid: false, reason: 'You have already used this coupon the maximum number of times.' };
  }
  if (coupon.minOrderAmount !== null && subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      reason: `Minimum order of $${coupon.minOrderAmount.toFixed(2)} required for this coupon.`,
    };
  }
  return { valid: true };
}

export function calculateCouponDiscount(
  discountType: DiscountType,
  discountValue: number,
  subtotal: number,
  maxDiscountAmount: number | null = null,
): number {
  if (subtotal <= 0 || discountValue <= 0) return 0;

  let raw =
    discountType === DiscountType.PERCENTAGE
      ? (subtotal * discountValue) / 100
      : discountValue;

  if (maxDiscountAmount !== null && raw > maxDiscountAmount) {
    raw = maxDiscountAmount;
  }

  return roundMoney(Math.min(raw, subtotal));
}

export function calculateShippingCost(
  subtotalAfterDiscount: number,
  shippingMethod: 'STANDARD' | 'EXPRESS',
): number {
  if (subtotalAfterDiscount <= 0) return 0;
  if (shippingMethod === 'EXPRESS') {
    return EXPRESS_SHIPPING_RATE;
  }
  return subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_RATE;
}

export function calculateOrderTotals(input: {
  items: Array<{ unitPrice: number; quantity: number }>;
  shippingMethod?: 'STANDARD' | 'EXPRESS';
  discountAmount?: number;
}) {
  const subtotal = roundMoney(
    input.items.reduce((sum, item) => sum + roundMoney(item.unitPrice) * item.quantity, 0),
  );
  const discountAmount = roundMoney(Math.min(Math.max(0, input.discountAmount ?? 0), subtotal));
  const taxableSubtotal = roundMoney(Math.max(0, subtotal - discountAmount));
  const shippingMethod = input.shippingMethod ?? 'STANDARD';
  const shippingCost = calculateShippingCost(taxableSubtotal, shippingMethod);
  const taxAmount = roundMoney(taxableSubtotal * TAX_RATE);
  const totalAmount = roundMoney(taxableSubtotal + shippingCost + taxAmount);

  return {
    subtotal,
    discountAmount,
    shippingCost,
    taxAmount,
    totalAmount,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountToFreeShipping: roundMoney(Math.max(0, FREE_SHIPPING_THRESHOLD - taxableSubtotal)),
  };
}
