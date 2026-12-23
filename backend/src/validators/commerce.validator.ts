import { z } from 'zod';

export const cartItemAddSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  variantId: z.string().uuid('Invalid variant ID').optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
});

export const cartItemUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(50),
});

export const cartPreviewSchema = z.object({
  shippingMethod: z.enum(['STANDARD', 'EXPRESS']).default('STANDARD'),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

export const wishlistAddSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
});

export const createPaymentIntentSchema = z.object({
  addressId: z.string().uuid('Please select a shipping address'),
  shippingMethod: z.enum(['STANDARD', 'EXPRESS']).default('STANDARD'),
  couponCode: z.string().trim().max(40).optional().nullable(),
  customerNotes: z.string().trim().max(500).optional().nullable(),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.coerce.number().min(0).optional(),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .transform((s) => s.toUpperCase()),
  description: z.string().trim().max(240).optional().nullable(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.coerce.number().positive().max(10000),
  minOrderAmount: z.coerce.number().min(0).optional().nullable(),
  maxDiscountAmount: z.coerce.number().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perUserLimit: z.coerce.number().int().positive().default(1),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const reviewCreateSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(10).max(2000),
});

export const reviewUpdateSchema = reviewCreateSchema.partial();

export const orderStatusUpdateSchema = z.object({
  status: z.enum([
    'PENDING',
    'CONFIRMED',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'REFUNDED',
  ]),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
});

export const userStatusUpdateSchema = z.object({
  isActive: z.boolean(),
});
