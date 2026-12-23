import { Router } from 'express';
import { Role } from '@prisma/client';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import {
  categorySchema,
  createProductSchema,
  productQuerySchema,
  updateInventorySchema,
  updateProductSchema,
} from '../validators/catalog.validator';
import { uuidParamSchema } from '../validators/auth.validator';
import * as catalogService from '../services/catalog.service';
import * as reviewService from '../services/review.service';
import { reviewCreateSchema } from '../validators/commerce.validator';
import { z } from 'zod';

const router = Router();

// Categories
router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const data = await catalogService.listCategories(false);
    return sendSuccess(res, data);
  }),
);

router.get(
  '/categories/:slug',
  asyncHandler(async (req, res) => {
    const data = await catalogService.getCategoryBySlug(req.params.slug);
    return sendSuccess(res, data);
  }),
);

router.post(
  '/categories',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ body: categorySchema }),
  asyncHandler(async (req, res) => {
    const data = await catalogService.createCategory(req.body);
    return sendSuccess(res, data, { statusCode: 201, message: 'Category created.' });
  }),
);

router.patch(
  '/categories/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: categorySchema.partial() }),
  asyncHandler(async (req, res) => {
    const data = await catalogService.updateCategory(req.params.id, req.body);
    return sendSuccess(res, data, { message: 'Category updated.' });
  }),
);

router.delete(
  '/categories/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await catalogService.deleteCategory(req.params.id);
    return sendSuccess(res, null, { message: 'Category deleted.' });
  }),
);

// Products
router.get(
  '/products/brands',
  asyncHandler(async (_req, res) => {
    const brands = await catalogService.listBrands();
    return sendSuccess(res, brands);
  }),
);

router.get(
  '/products',
  validate({ query: productQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await catalogService.listProducts(req.query as never);
    return sendSuccess(res, result.items, { meta: result.meta });
  }),
);

router.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await catalogService.getProductBySlug(req.params.slug);
    return sendSuccess(res, product);
  }),
);

router.post(
  '/products',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ body: createProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await catalogService.createProduct(req.body);
    return sendSuccess(res, product, { statusCode: 201, message: 'Product created.' });
  }),
);

router.patch(
  '/products/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: updateProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await catalogService.updateProduct(req.params.id, req.body);
    return sendSuccess(res, product, { message: 'Product updated.' });
  }),
);

router.patch(
  '/products/:id/inventory',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: updateInventorySchema }),
  asyncHandler(async (req, res) => {
    const inv = await catalogService.updateProductInventory(req.params.id, req.body);
    return sendSuccess(res, inv, { message: 'Inventory updated.' });
  }),
);

router.delete(
  '/products/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const result = await catalogService.deleteProduct(req.params.id);
    return sendSuccess(res, result, {
      message: result.softDeleted
        ? 'Product deactivated to preserve order history.'
        : 'Product deleted.',
    });
  }),
);

// Product Reviews
router.get(
  '/products/:id/reviews',
  validate({
    params: uuidParamSchema,
    query: z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await reviewService.listProductReviews(req.params.id, page, limit);
    return sendSuccess(res, { items: result.items, distribution: result.distribution }, { meta: result.meta });
  }),
);

router.post(
  '/products/:id/reviews',
  requireAuth,
  validate({ params: uuidParamSchema, body: reviewCreateSchema }),
  asyncHandler(async (req, res) => {
    const review = await reviewService.createReview(req.user!.id, req.params.id, req.body);
    return sendSuccess(res, review, { statusCode: 201, message: 'Thank you for your verified review.' });
  }),
);

export default router;
