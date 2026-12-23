import { Router } from 'express';
import { OrderStatus, Role } from '@prisma/client';
import multer from 'multer';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { uuidParamSchema } from '../validators/auth.validator';
import {
  createPaymentIntentSchema,
  orderStatusUpdateSchema,
  userStatusUpdateSchema,
} from '../validators/commerce.validator';
import * as orderService from '../services/order.service';
import * as adminService from '../services/admin.service';
import * as catalogService from '../services/catalog.service';
import * as uploadService from '../services/upload.service';
import { BadRequestError } from '../utils/errors';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(BadRequestError('Only JPEG, PNG, and WebP images are permitted.'));
    }
    return cb(null, true);
  },
});

// Payments
router.get('/payments/config', (_req, res) => {
  return sendSuccess(res, orderService.getStripeConfigStatus());
});

router.post(
  '/payments/create-intent',
  requireAuth,
  validate({ body: createPaymentIntentSchema }),
  asyncHandler(async (req, res) => {
    const intent = await orderService.createCheckoutPaymentIntent(req.user!.id, req.body);
    return sendSuccess(res, intent, { statusCode: 201 });
  }),
);

// Orders (Customer & Admin)
router.get(
  '/orders/admin/all',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({
    query: z.object({
      q: z.string().optional(),
      status: z.nativeEnum(OrderStatus).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await orderService.listAllOrdersAdmin(req.query as never);
    return sendSuccess(res, result.items, { meta: result.meta });
  }),
);

router.patch(
  '/orders/admin/:id/status',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: orderStatusUpdateSchema }),
  asyncHandler(async (req, res) => {
    const order = await orderService.updateOrderStatusAdmin(
      req.params.id,
      req.body.status,
      req.body.trackingNumber,
    );
    return sendSuccess(res, order, { message: 'Order status updated.' });
  }),
);

router.get(
  '/orders',
  requireAuth,
  validate({
    query: z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await orderService.listUserOrders(req.user!.id, page, limit);
    return sendSuccess(res, result.items, { meta: result.meta });
  }),
);

router.get(
  '/orders/:id',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const order = await orderService.getOrderById(
      req.user!.id,
      req.user!.role === Role.ADMIN,
      req.params.id,
    );
    return sendSuccess(res, order);
  }),
);

router.post(
  '/orders/:id/cancel',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const order = await orderService.cancelOrder(
      req.user!.id,
      req.user!.role === Role.ADMIN,
      req.params.id,
    );
    return sendSuccess(res, order, { message: 'Order cancelled and inventory restored.' });
  }),
);

// Uploads (Admin)
router.get(
  '/uploads/status',
  requireAuth,
  requireRole(Role.ADMIN),
  (_req, res) => sendSuccess(res, uploadService.getUploadStatus()),
);

router.post(
  '/uploads/image',
  requireAuth,
  requireRole(Role.ADMIN),
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw BadRequestError('Please attach an image file.');
    const result = await uploadService.uploadImageToCloudinary(
      req.file.buffer,
      req.file.originalname,
    );
    return sendSuccess(res, result, { statusCode: 201, message: 'Image uploaded to Cloudinary.' });
  }),
);

// Admin Dashboard & User Management
router.get(
  '/admin/overview',
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await adminService.getAdminOverview();
    return sendSuccess(res, data);
  }),
);

router.get(
  '/admin/analytics',
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await adminService.getAdminAnalytics();
    return sendSuccess(res, data);
  }),
);

router.get(
  '/admin/products',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({
    query: z.object({
      q: z.string().optional(),
      category: z.string().optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      q?: string;
      category?: string;
      page: number;
      limit: number;
    };
    const result = await catalogService.listProducts({
      ...q,
      includeInactive: true,
    });
    return sendSuccess(res, result.items, { meta: result.meta });
  }),
);

router.get(
  '/admin/categories',
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await catalogService.listCategories(true);
    return sendSuccess(res, data);
  }),
);

router.get(
  '/admin/users',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({
    query: z.object({
      q: z.string().optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await adminService.listUsersAdmin(req.query as never);
    return sendSuccess(res, result.items, { meta: result.meta });
  }),
);

router.get(
  '/admin/users/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const user = await adminService.getUserDetailAdmin(req.params.id);
    return sendSuccess(res, user);
  }),
);

router.patch(
  '/admin/users/:id/status',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: userStatusUpdateSchema }),
  asyncHandler(async (req, res) => {
    const updated = await adminService.updateUserStatusAdmin(
      req.user!.id,
      req.params.id,
      req.body.isActive,
    );
    return sendSuccess(res, updated, {
      message: updated.isActive ? 'Account activated.' : 'Account suspended.',
    });
  }),
);

export default router;
