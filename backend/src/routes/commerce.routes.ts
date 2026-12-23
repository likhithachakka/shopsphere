import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { uuidParamSchema, addressSchema } from '../validators/auth.validator';
import {
  cartItemAddSchema,
  cartItemUpdateSchema,
  cartPreviewSchema,
  couponSchema,
  newsletterSchema,
  reviewUpdateSchema,
  validateCouponSchema,
  wishlistAddSchema,
} from '../validators/commerce.validator';
import * as cartService from '../services/cart.service';
import * as addressService from '../services/address.service';
import * as couponService from '../services/coupon.service';
import * as reviewService from '../services/review.service';
import { prisma } from '../config/prisma';

const router = Router();

// Cart
router.get(
  '/cart',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cart = await cartService.getCart(req.user!.id);
    return sendSuccess(res, cart);
  }),
);

router.post(
  '/cart/preview',
  requireAuth,
  validate({ body: cartPreviewSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.getCart(req.user!.id, req.body);
    return sendSuccess(res, cart);
  }),
);

router.post(
  '/cart/items',
  requireAuth,
  validate({ body: cartItemAddSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.addToCart(req.user!.id, req.body);
    return sendSuccess(res, cart, { statusCode: 201, message: 'Added to cart.' });
  }),
);

router.patch(
  '/cart/items/:id',
  requireAuth,
  validate({ params: uuidParamSchema, body: cartItemUpdateSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.updateCartItem(req.user!.id, req.params.id, req.body.quantity);
    return sendSuccess(res, cart);
  }),
);

router.delete(
  '/cart/items/:id',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.removeCartItem(req.user!.id, req.params.id);
    return sendSuccess(res, cart, { message: 'Item removed from cart.' });
  }),
);

router.delete(
  '/cart',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cart = await cartService.clearCart(req.user!.id);
    return sendSuccess(res, cart, { message: 'Cart cleared.' });
  }),
);

// Wishlist
router.get(
  '/wishlist',
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await cartService.getWishlist(req.user!.id);
    return sendSuccess(res, items);
  }),
);

router.post(
  '/wishlist/items',
  requireAuth,
  validate({ body: wishlistAddSchema }),
  asyncHandler(async (req, res) => {
    const items = await cartService.addToWishlist(req.user!.id, req.body.productId);
    return sendSuccess(res, items, { statusCode: 201, message: 'Saved to wishlist.' });
  }),
);

router.delete(
  '/wishlist/items/:productId',
  requireAuth,
  validate({ params: z.object({ productId: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    const items = await cartService.removeFromWishlist(req.user!.id, req.params.productId);
    return sendSuccess(res, items, { message: 'Removed from wishlist.' });
  }),
);

router.post(
  '/wishlist/items/:productId/move-to-cart',
  requireAuth,
  validate({ params: z.object({ productId: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    const data = await cartService.moveWishlistItemToCart(req.user!.id, req.params.productId);
    return sendSuccess(res, data, { message: 'Moved to cart.' });
  }),
);

// Addresses
router.get(
  '/addresses',
  requireAuth,
  asyncHandler(async (req, res) => {
    const addresses = await addressService.listAddresses(req.user!.id);
    return sendSuccess(res, addresses);
  }),
);

router.post(
  '/addresses',
  requireAuth,
  validate({ body: addressSchema }),
  asyncHandler(async (req, res) => {
    const address = await addressService.createAddress(req.user!.id, req.body);
    return sendSuccess(res, address, { statusCode: 201, message: 'Address saved.' });
  }),
);

router.patch(
  '/addresses/:id',
  requireAuth,
  validate({ params: uuidParamSchema, body: addressSchema.partial() }),
  asyncHandler(async (req, res) => {
    const address = await addressService.updateAddress(req.user!.id, req.params.id, req.body);
    return sendSuccess(res, address, { message: 'Address updated.' });
  }),
);

router.patch(
  '/addresses/:id/default',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    const address = await addressService.setDefaultAddress(req.user!.id, req.params.id);
    return sendSuccess(res, address, { message: 'Default address updated.' });
  }),
);

router.delete(
  '/addresses/:id',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await addressService.deleteAddress(req.user!.id, req.params.id);
    return sendSuccess(res, null, { message: 'Address deleted.' });
  }),
);

// Coupons
router.post(
  '/coupons/validate',
  requireAuth,
  validate({ body: validateCouponSchema }),
  asyncHandler(async (req, res) => {
    const data = await couponService.validateCouponForUser(
      req.user!.id,
      req.body.code,
      req.body.subtotal,
    );
    return sendSuccess(res, data, { message: `Coupon ${data.code} applied.` });
  }),
);

router.get(
  '/coupons',
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const data = await couponService.listAllCoupons();
    return sendSuccess(res, data);
  }),
);

router.post(
  '/coupons',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ body: couponSchema }),
  asyncHandler(async (req, res) => {
    const data = await couponService.createCoupon(req.body);
    return sendSuccess(res, data, { statusCode: 201, message: 'Coupon created.' });
  }),
);

router.patch(
  '/coupons/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema, body: couponSchema.partial() }),
  asyncHandler(async (req, res) => {
    const data = await couponService.updateCoupon(req.params.id, req.body);
    return sendSuccess(res, data, { message: 'Coupon updated.' });
  }),
);

router.delete(
  '/coupons/:id',
  requireAuth,
  requireRole(Role.ADMIN),
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await couponService.deleteCoupon(req.params.id);
    return sendSuccess(res, null, { message: 'Coupon deleted.' });
  }),
);

// Reviews update/delete
router.patch(
  '/reviews/:id',
  requireAuth,
  validate({ params: uuidParamSchema, body: reviewUpdateSchema }),
  asyncHandler(async (req, res) => {
    const data = await reviewService.updateReview(req.user!.id, req.params.id, req.body);
    return sendSuccess(res, data, { message: 'Review updated.' });
  }),
);

router.delete(
  '/reviews/:id',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await reviewService.deleteReview(
      req.user!.id,
      req.user!.role === Role.ADMIN,
      req.params.id,
    );
    return sendSuccess(res, null, { message: 'Review deleted.' });
  }),
);

// Notifications
router.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
    return sendSuccess(res, data);
  }),
);

router.patch(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true },
    });
    return sendSuccess(res, null, { message: 'All notifications marked as read.' });
  }),
);

router.patch(
  '/notifications/:id/read',
  requireAuth,
  validate({ params: uuidParamSchema }),
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user!.id },
      data: { isRead: true },
    });
    return sendSuccess(res, null);
  }),
);

// Newsletter
router.post(
  '/newsletter/subscribe',
  validate({ body: newsletterSchema }),
  asyncHandler(async (req, res) => {
    await prisma.newsletterSubscriber.upsert({
      where: { email: req.body.email },
      update: { isActive: true },
      create: { email: req.body.email, isActive: true },
    });
    return sendSuccess(res, { subscribed: true }, {
      statusCode: 201,
      message: 'Thanks for subscribing to ShopSphere updates.',
    });
  }),
);

export default router;
