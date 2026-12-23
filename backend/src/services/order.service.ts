import { OrderStatus, PaymentStatus, NotificationType, Prisma } from '@prisma/client';
import Stripe from 'stripe';
import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { stripeClient } from '../config/integrations';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
} from '../utils/errors';
import { buildPaginationMeta, toCents } from '../utils/helpers';
import {
  calculateCouponDiscount,
  calculateOrderTotals,
  validateCouponEligibility,
} from './pricing.service';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../emails/mailer';

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SS-${year}-${suffix}`;
}

function serializeOrder(
  order: Prisma.OrderGetPayload<{
    include: {
      items: true;
      payments: true;
      user: { select: { id: true; email: true; firstName: true; lastName: true } };
    };
  }>,
) {
  return {
    ...order,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    shippingCost: Number(order.shippingCost),
    taxAmount: Number(order.taxAmount),
    totalAmount: Number(order.totalAmount),
    items: order.items.map((item) => ({
      ...item,
      unitPrice: Number(item.unitPrice),
      totalPrice: Number(item.totalPrice),
    })),
    payments: order.payments.map((p) => ({
      id: p.id,
      provider: p.provider,
      stripePaymentIntentId: p.stripePaymentIntentId,
      amount: Number(p.amount),
      currency: p.currency,
      status: p.status,
      paymentMethodType: p.paymentMethodType,
      failureReason: p.failureReason,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
  };
}

const ORDER_INCLUDE = {
  items: true,
  payments: { orderBy: { createdAt: 'desc' as const } },
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
};

export function getStripeConfigStatus() {
  return {
    configured: env.stripeConfigured,
    webhookConfigured: env.stripeWebhookConfigured,
    currency: 'usd',
    missingVariables: [
      ...(!env.stripeConfigured ? ['STRIPE_SECRET_KEY'] : []),
      ...(!env.stripeWebhookConfigured ? ['STRIPE_WEBHOOK_SECRET'] : []),
    ],
  };
}

/**
 * Creates a pending order with atomic inventory reservation and a real Stripe PaymentIntent.
 * Never simulates fake payment success when Stripe credentials are absent.
 */
export async function createCheckoutPaymentIntent(
  userId: string,
  input: {
    addressId: string;
    shippingMethod: 'STANDARD' | 'EXPRESS';
    couponCode?: string | null;
    customerNotes?: string | null;
  },
) {
  if (!stripeClient || !env.stripeConfigured) {
    throw ServiceUnavailableError(
      'Stripe payment processing is not configured on this server. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend/.env and VITE_STRIPE_PUBLISHABLE_KEY in frontend/.env to enable live test-mode payments.',
      'STRIPE_NOT_CONFIGURED',
      { requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'VITE_STRIPE_PUBLISHABLE_KEY'] },
    );
  }

  const address = await prisma.address.findFirst({
    where: { id: input.addressId, userId },
  });
  if (!address) throw BadRequestError('Selected shipping address was not found');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFoundError('User not found');

  const created = await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
                inventory: true,
              },
            },
            variant: { include: { inventory: true } },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw BadRequestError('Your cart is empty');
    }

    // Recompute prices strictly from database and decrement inventory atomically
    const orderItemsData: Array<{
      productId: string;
      variantId: string | null;
      productName: string;
      productSlug: string;
      variantLabel: string | null;
      sku: string;
      imageUrl: string | null;
      unitPrice: number;
      quantity: number;
      totalPrice: number;
    }> = [];

    for (const item of cart.items) {
      if (!item.product.isActive) {
        throw ConflictError(`"${item.product.name}" is no longer available`);
      }

      const unitPrice = item.variant?.priceOverride
        ? Number(item.variant.priceOverride)
        : Number(item.product.price);

      const invWhere = item.variantId
        ? { variantId: item.variantId, quantity: { gte: item.quantity } }
        : { productId: item.productId, variantId: null, quantity: { gte: item.quantity } };

      const decremented = await tx.inventory.updateMany({
        where: invWhere,
        data: { quantity: { decrement: item.quantity } },
      });

      if (decremented.count === 0) {
        throw ConflictError(
          `Insufficient stock for "${item.product.name}"${item.variant ? ` (${item.variant.name})` : ''}.`,
          'INSUFFICIENT_STOCK',
        );
      }

      orderItemsData.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: item.product.name,
        productSlug: item.product.slug,
        variantLabel: item.variant?.name ?? null,
        sku: item.variant?.sku ?? item.product.sku,
        imageUrl: item.product.images[0]?.url ?? null,
        unitPrice,
        quantity: item.quantity,
        totalPrice: Number((unitPrice * item.quantity).toFixed(2)),
      });
    }

    const rawSubtotal = orderItemsData.reduce((s, i) => s + i.totalPrice, 0);

    let couponId: string | null = null;
    let couponCode: string | null = null;
    let discountAmount = 0;

    if (input.couponCode) {
      const normalized = input.couponCode.trim().toUpperCase();
      const coupon = await tx.coupon.findUnique({ where: { code: normalized } });
      if (!coupon) throw BadRequestError('Coupon code not found');

      const userUsageCount = await tx.couponUsage.count({
        where: { couponId: coupon.id, userId },
      });

      const eligibility = validateCouponEligibility(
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

      if (!eligibility.valid) {
        throw BadRequestError(eligibility.reason ?? 'Coupon cannot be applied');
      }

      // Atomic usage limit guard
      if (coupon.usageLimit !== null) {
        const bumped = await tx.coupon.updateMany({
          where: { id: coupon.id, usageCount: { lt: coupon.usageLimit } },
          data: { usageCount: { increment: 1 } },
        });
        if (bumped.count === 0) {
          throw ConflictError('This coupon has reached its usage limit');
        }
      } else {
        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usageCount: { increment: 1 } },
        });
      }

      discountAmount = calculateCouponDiscount(
        coupon.discountType,
        Number(coupon.discountValue),
        rawSubtotal,
        coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
      );
      couponId = coupon.id;
      couponCode = coupon.code;
    }

    const totals = calculateOrderTotals({
      items: orderItemsData.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity })),
      shippingMethod: input.shippingMethod,
      discountAmount,
    });

    const orderNumber = generateOrderNumber();
    const order = await tx.order.create({
      data: {
        orderNumber,
        userId,
        addressId: address.id,
        shippingAddressSnapshot: {
          label: address.label,
          fullName: address.fullName,
          phone: address.phone,
          streetLine1: address.streetLine1,
          streetLine2: address.streetLine2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
        },
        shippingMethod: input.shippingMethod,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        shippingCost: totals.shippingCost,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        couponId,
        couponCode,
        customerNotes: input.customerNotes ?? null,
        items: { create: orderItemsData },
      },
      include: ORDER_INCLUDE,
    });

    if (couponId && discountAmount > 0) {
      await tx.couponUsage.create({
        data: { couponId, userId, orderId: order.id, discountAmount },
      });
    }

    return order;
  });

  // Create real Stripe PaymentIntent with exact server-calculated cent amount
  try {
    const paymentIntent = await stripeClient.paymentIntents.create({
      amount: toCents(Number(created.totalAmount)),
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      metadata: {
        orderId: created.id,
        orderNumber: created.orderNumber,
        userId,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: created.id,
        stripePaymentIntentId: paymentIntent.id,
        amount: created.totalAmount,
        currency: 'usd',
        status: PaymentStatus.PENDING,
      },
    });

    return {
      orderId: created.id,
      orderNumber: created.orderNumber,
      clientSecret: paymentIntent.client_secret,
      amount: Number(created.totalAmount),
      currency: 'usd',
    };
  } catch (err) {
    // Roll back reserved inventory if Stripe fails to create the intent
    await restoreOrderInventoryAndCancel(created.id, 'Stripe PaymentIntent initialization failed');
    throw err;
  }
}

async function releaseCouponUsageTx(tx: Prisma.TransactionClient, orderId: string) {
  const usage = await tx.couponUsage.findUnique({ where: { orderId } });
  if (!usage) return;
  await tx.couponUsage.delete({ where: { id: usage.id } });
  await tx.coupon.updateMany({
    where: { id: usage.couponId, usageCount: { gt: 0 } },
    data: { usageCount: { decrement: 1 } },
  });
}

async function restoreOrderInventoryAndCancel(orderId: string, reason?: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.inventoryRestored) return;

    for (const item of order.items) {
      if (item.variantId) {
        await tx.inventory.updateMany({
          where: { variantId: item.variantId },
          data: { quantity: { increment: item.quantity } },
        });
      } else {
        await tx.inventory.updateMany({
          where: { productId: item.productId, variantId: null },
          data: { quantity: { increment: item.quantity } },
        });
      }
    }

    await releaseCouponUsageTx(tx, orderId);

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.FAILED,
        inventoryRestored: true,
        cancelledAt: new Date(),
      },
    });

    if (reason) {
      await tx.payment.updateMany({
        where: { orderId },
        data: { status: PaymentStatus.FAILED, failureReason: reason },
      });
    }
  });
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
  if (!stripeClient || !env.stripeWebhookConfigured) {
    throw ServiceUnavailableError('Stripe webhook secret not configured');
  }
  if (!signature) {
    throw BadRequestError('Missing Stripe-Signature header');
  }

  let event: Stripe.Event;
  try {
    event = stripeClient.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    throw BadRequestError(
      `Webhook signature verification failed: ${err instanceof Error ? err.message : 'invalid'}`,
    );
  }

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object as Stripe.PaymentIntent;
    const payment = await prisma.payment.findUnique({
      where: { stripePaymentIntentId: intent.id },
      include: { order: { include: { items: true, user: true } } },
    });
    if (!payment || payment.status === PaymentStatus.SUCCEEDED) {
      return { received: true, idempotent: true };
    }

    const expectedCents = toCents(Number(payment.amount));
    const receivedCents = intent.amount_received || intent.amount;
    if (receivedCents !== expectedCents || intent.currency.toLowerCase() !== payment.currency.toLowerCase()) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          failureReason: `Amount or currency mismatch: expected ${expectedCents} ${payment.currency}, received ${receivedCents} ${intent.currency}`,
        },
      });
      throw BadRequestError('Payment amount or currency mismatch', 'PAYMENT_MISMATCH');
    }

    if (payment.order.status === OrderStatus.CANCELLED || payment.order.inventoryRestored) {
      // Late webhook after cancellation/stock restoration: mark payment succeeded for admin refund review
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          paidAt: new Date(),
          failureReason: 'Order was already cancelled before webhook arrived; manual refund required.',
        },
      });
      return { received: true, requiresManualRefund: true };
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          paymentMethodType: intent.payment_method_types?.[0] ?? 'card',
          paidAt: new Date(),
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          status: OrderStatus.CONFIRMED,
          paymentStatus: PaymentStatus.SUCCEEDED,
          paidAt: new Date(),
        },
      });

      for (const item of payment.order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { salesCount: { increment: item.quantity } },
        });
      }

      // Clear customer's cart after verified payment
      const cart = await tx.cart.findUnique({ where: { userId: payment.order.userId } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }

      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          type: NotificationType.ORDER,
          title: `Order ${payment.order.orderNumber} confirmed`,
          message: `Payment of $${Number(payment.order.totalAmount).toFixed(2)} succeeded.`,
          link: '/account/orders',
        },
      });
    });

    await sendOrderConfirmationEmail(payment.order.user.email, {
      orderNumber: payment.order.orderNumber,
      totalAmount: Number(payment.order.totalAmount).toFixed(2),
      items: payment.order.items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        totalPrice: Number(i.totalPrice).toFixed(2),
      })),
    });
  } else if (event.type === 'payment_intent.payment_failed') {
    const intent = event.data.object as Stripe.PaymentIntent;
    const payment = await prisma.payment.findUnique({
      where: { stripePaymentIntentId: intent.id },
    });
    if (payment && payment.status !== PaymentStatus.FAILED) {
      await restoreOrderInventoryAndCancel(
        payment.orderId,
        intent.last_payment_error?.message ?? 'Payment failed',
      );
    }
  }

  return { received: true };
}

// ============================================================================
// ORDER QUERIES & MANAGEMENT
// ============================================================================

export async function listUserOrders(userId: string, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  const [total, orders] = await Promise.all([
    prisma.order.count({ where: { userId } }),
    prisma.order.findMany({
      where: { userId },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);
  return {
    items: orders.map(serializeOrder),
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function getOrderById(userId: string, isAdmin: boolean, orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });
  if (!order) throw NotFoundError('Order not found');
  if (order.userId !== userId && !isAdmin) {
    throw ForbiddenError('You do not have access to this order');
  }
  return serializeOrder(order);
}

export async function cancelOrder(userId: string, isAdmin: boolean, orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: true },
  });
  if (!order) throw NotFoundError('Order not found');
  if (order.userId !== userId && !isAdmin) {
    throw ForbiddenError('You cannot cancel this order');
  }

  const cancellable: OrderStatus[] = [OrderStatus.PENDING, OrderStatus.CONFIRMED];
  if (!isAdmin && !cancellable.includes(order.status)) {
    throw BadRequestError('Only pending or confirmed orders can be cancelled.');
  }
  if (order.status === OrderStatus.CANCELLED) {
    throw BadRequestError('This order is already cancelled.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (!order.inventoryRestored) {
      for (const item of order.items) {
        if (item.variantId) {
          await tx.inventory.updateMany({
            where: { variantId: item.variantId },
            data: { quantity: { increment: item.quantity } },
          });
        } else {
          await tx.inventory.updateMany({
            where: { productId: item.productId, variantId: null },
            data: { quantity: { increment: item.quantity } },
          });
        }
      }
      await releaseCouponUsageTx(tx, orderId);
    }

    return tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
        inventoryRestored: true,
        paymentStatus:
          order.paymentStatus === PaymentStatus.SUCCEEDED
            ? PaymentStatus.REFUNDED
            : PaymentStatus.CANCELLED,
      },
      include: ORDER_INCLUDE,
    });
  });

  await sendOrderStatusEmail(order.user.email, order.orderNumber, 'CANCELLED');
  return serializeOrder(updated);
}

export async function listAllOrdersAdmin(params: {
  q?: string;
  status?: OrderStatus;
  page: number;
  limit: number;
}) {
  const where: Prisma.OrderWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.q) {
    where.OR = [
      { orderNumber: { contains: params.q, mode: 'insensitive' } },
      { user: { email: { contains: params.q, mode: 'insensitive' } } },
      { user: { firstName: { contains: params.q, mode: 'insensitive' } } },
      { user: { lastName: { contains: params.q, mode: 'insensitive' } } },
    ];
  }

  const skip = (params.page - 1) * params.limit;
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.limit,
    }),
  ]);

  return {
    items: orders.map(serializeOrder),
    meta: buildPaginationMeta(params.page, params.limit, total),
  };
}

export async function updateOrderStatusAdmin(
  orderId: string,
  status: OrderStatus,
  trackingNumber?: string | null,
) {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: true },
  });
  if (!existing) throw NotFoundError('Order not found');

  const updated = await prisma.$transaction(async (tx) => {
    const shouldRestoreStock =
      (status === OrderStatus.CANCELLED || status === OrderStatus.REFUNDED) &&
      !existing.inventoryRestored;

    if (shouldRestoreStock) {
      for (const item of existing.items) {
        if (item.variantId) {
          await tx.inventory.updateMany({
            where: { variantId: item.variantId },
            data: { quantity: { increment: item.quantity } },
          });
        } else {
          await tx.inventory.updateMany({
            where: { productId: item.productId, variantId: null },
            data: { quantity: { increment: item.quantity } },
          });
        }
      }
      await releaseCouponUsageTx(tx, orderId);
    }

    const res = await tx.order.update({
      where: { id: orderId },
      data: {
        status,
        ...(trackingNumber !== undefined ? { trackingNumber } : {}),
        ...(status === OrderStatus.SHIPPED ? { shippedAt: new Date() } : {}),
        ...(status === OrderStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
        ...(status === OrderStatus.CANCELLED ? { cancelledAt: new Date() } : {}),
        ...(status === OrderStatus.REFUNDED ? { paymentStatus: PaymentStatus.REFUNDED } : {}),
        ...(shouldRestoreStock ? { inventoryRestored: true } : {}),
      },
      include: ORDER_INCLUDE,
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        type: NotificationType.ORDER,
        title: `Order ${existing.orderNumber} is ${status}`,
        message: trackingNumber
          ? `Tracking number: ${trackingNumber}`
          : `Your order status has been updated to ${status}.`,
        link: '/account/orders',
      },
    });

    return res;
  });

  await sendOrderStatusEmail(existing.user.email, existing.orderNumber, status, trackingNumber);
  return serializeOrder(updated);
}
