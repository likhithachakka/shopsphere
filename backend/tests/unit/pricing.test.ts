import { describe, it, expect } from 'vitest';
import { DiscountType } from '@prisma/client';
import {
  calculateCouponDiscount,
  calculateOrderTotals,
  calculateShippingCost,
  validateCouponEligibility,
} from '../../src/services/pricing.service';

describe('Pricing & Coupon Calculations (Unit)', () => {
  it('computes percentage discount with max cap accurately', () => {
    const discount = calculateCouponDiscount(DiscountType.PERCENTAGE, 20, 1000, 120);
    expect(discount).toBe(120);
  });

  it('computes percentage discount without cap accurately', () => {
    const discount = calculateCouponDiscount(DiscountType.PERCENTAGE, 10, 249.5, null);
    expect(discount).toBe(24.95);
  });

  it('never allows fixed discount to exceed subtotal', () => {
    const discount = calculateCouponDiscount(DiscountType.FIXED, 100, 45, null);
    expect(discount).toBe(45);
  });

  it('grants free standard shipping above $150 threshold', () => {
    expect(calculateShippingCost(150, 'STANDARD')).toBe(0);
    expect(calculateShippingCost(149.99, 'STANDARD')).toBe(12);
    expect(calculateShippingCost(300, 'EXPRESS')).toBe(24);
  });

  it('computes subtotal, discount, shipping, tax, and grand total', () => {
    const totals = calculateOrderTotals({
      items: [
        { unitPrice: 100, quantity: 2 },
        { unitPrice: 25, quantity: 1 },
      ],
      discountAmount: 25,
      shippingMethod: 'STANDARD',
    });

    expect(totals.subtotal).toBe(225);
    expect(totals.discountAmount).toBe(25);
    expect(totals.shippingCost).toBe(0); // 200 >= 150
    expect(totals.taxAmount).toBe(16); // 8% of 200
    expect(totals.totalAmount).toBe(216);
  });

  it('rejects expired, inactive, exhausted, or under-minimum coupons', () => {
    const base = {
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 100,
      maxDiscountAmount: 50,
      usageLimit: 10,
      usageCount: 2,
      perUserLimit: 1,
      userUsageCount: 0,
      startsAt: new Date(Date.now() - 86400000),
      expiresAt: new Date(Date.now() + 86400000),
      isActive: true,
    };

    expect(validateCouponEligibility(base, 120).valid).toBe(true);
    expect(validateCouponEligibility({ ...base, isActive: false }, 120).valid).toBe(false);
    expect(validateCouponEligibility({ ...base, expiresAt: new Date(Date.now() - 1000) }, 120).valid).toBe(false);
    expect(validateCouponEligibility({ ...base, usageCount: 10 }, 120).valid).toBe(false);
    expect(validateCouponEligibility({ ...base, userUsageCount: 1 }, 120).valid).toBe(false);
    expect(validateCouponEligibility(base, 60).valid).toBe(false);
  });
});
