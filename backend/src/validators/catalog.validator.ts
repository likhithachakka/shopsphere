import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().optional().default(true),
});

const productImageInputSchema = z.object({
  url: z.string().trim().min(1).max(600),
  altText: z.string().trim().min(1).max(160),
  isPrimary: z.boolean().optional().default(false),
  cloudinaryPublicId: z.string().optional().nullable(),
});

const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(100),
  sku: z.string().trim().min(2).max(60),
  priceOverride: z.coerce.number().positive().optional().nullable(),
  attributes: z.record(z.string()).default({}),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(8),
  isActive: z.boolean().optional().default(true),
});

export const createProductSchema = z.object({
  categoryId: z.string().uuid('Valid category is required'),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).optional(),
  sku: z.string().trim().min(2).max(60),
  brand: z.string().trim().min(1).max(80),
  shortDescription: z.string().trim().min(5).max(300),
  description: z.string().trim().min(10).max(5000),
  price: z.coerce.number().positive('Price must be positive').max(1000000),
  compareAtPrice: z.coerce.number().positive().max(1000000).optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  isTrending: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  tags: z.array(z.string().trim().min(1).max(40)).optional().default([]),
  specifications: z.record(z.string()).optional().nullable(),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(8),
  images: z.array(productImageInputSchema).min(1, 'At least one product image is required'),
  variants: z.array(productVariantInputSchema).optional().default([]),
});

export const updateProductSchema = createProductSchema.partial().extend({
  images: z.array(productImageInputSchema).min(1).optional(),
});

export const updateInventorySchema = z.object({
  variantId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().int().min(0).max(1000000),
  lowStockThreshold: z.coerce.number().int().min(0).max(100000).optional(),
});

export const productQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  brand: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  trending: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  newArrival: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  inStock: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'popular', 'rating'])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
});
