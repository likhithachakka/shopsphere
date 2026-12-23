import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { Role, DiscountType } from '@prisma/client';

// Point tests at the isolated PostgreSQL test database before importing app
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://shopsphere:shopsphere_dev_password@localhost:5432/shopsphere_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_characters_long';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_characters_long';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.STRIPE_SECRET_KEY = '';
process.env.STRIPE_WEBHOOK_SECRET = '';

import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { hashPassword } from '../../src/utils/auth';

const app = createApp();

describe('ShopSphere REST API (Integration)', () => {
  const customerAgent = request.agent(app);
  const adminAgent = request.agent(app);

  let categoryId = '';
  let productId = '';
  let productSlug = '';
  let addressId = '';

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('shopsphere_test')) {
      throw new Error(
        `Refusing to wipe non-test database: ${process.env.DATABASE_URL}`,
      );
    }
    // Reset test tables cleanly
    await prisma.couponUsage.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.review.deleteMany();
    await prisma.cartItem.deleteMany();
    await prisma.cart.deleteMany();
    await prisma.wishlistItem.deleteMany();
    await prisma.wishlist.deleteMany();
    await prisma.inventory.deleteMany();
    await prisma.productVariant.deleteMany();
    await prisma.productImage.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.coupon.deleteMany();
    await prisma.address.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.newsletterSubscriber.deleteMany();
    await prisma.user.deleteMany();

    const adminHash = await hashPassword('AdminPass123');
    await prisma.user.create({
      data: {
        email: 'admin@test.shopsphere.dev',
        passwordHash: adminHash,
        firstName: 'Test',
        lastName: 'Admin',
        role: Role.ADMIN,
        isEmailVerified: true,
        isActive: true,
      },
    });

    await prisma.coupon.create({
      data: {
        code: 'TEST10',
        discountType: DiscountType.PERCENTAGE,
        discountValue: 10,
        minOrderAmount: 50,
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/v1/health confirms DB connectivity', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  it('registers customer, rejects weak passwords, and prevents duplicate emails', async () => {
    const weak = await customerAgent.post('/api/v1/auth/register').send({
      email: 'weak@test.dev',
      password: 'short',
      firstName: 'Weak',
      lastName: 'User',
    });
    expect(weak.status).toBe(400);

    const ok = await customerAgent.post('/api/v1/auth/register').send({
      email: 'buyer@test.shopsphere.dev',
      password: 'BuyerPass123',
      firstName: 'Maya',
      lastName: 'Lin',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.user.role).toBe('CUSTOMER');

    const dup = await request(app).post('/api/v1/auth/register').send({
      email: 'buyer@test.shopsphere.dev',
      password: 'BuyerPass123',
      firstName: 'Maya',
      lastName: 'Lin',
    });
    expect(dup.status).toBe(409);
  });

  it('enforces RBAC: customer cannot access admin endpoints', async () => {
    const res = await customerAgent.get('/api/v1/admin/overview');
    expect(res.status).toBe(403);
  });

  it('admin signs in, creates category and product with inventory', async () => {
    const login = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@test.shopsphere.dev',
      password: 'AdminPass123',
    });
    expect(login.status).toBe(200);

    const cat = await adminAgent.post('/api/v1/categories').send({
      name: 'Audio Gear',
      description: 'Test category for headphones',
    });
    expect(cat.status).toBe(201);
    categoryId = cat.body.data.id;

    const prod = await adminAgent.post('/api/v1/products').send({
      categoryId,
      name: 'Studio Reference Headphones',
      sku: 'TEST-AUD-001',
      brand: 'Sora',
      shortDescription: 'Precision studio headphones for testing.',
      description: 'Full detailed description of the studio reference headphones.',
      price: 200,
      stock: 5,
      images: [{ url: '/images/headphones.jpg', altText: 'Headphones', isPrimary: true }],
    });
    expect(prod.status).toBe(201);
    productId = prod.body.data.id;
    productSlug = prod.body.data.slug;
    expect(prod.body.data.totalStock).toBe(5);
  });

  it('public catalog search & product detail return live database records', async () => {
    const list = await request(app).get('/api/v1/products?q=Studio');
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);

    const detail = await request(app).get(`/api/v1/products/${productSlug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.sku).toBe('TEST-AUD-001');
  });

  it('validates cart stock limits, server-side pricing, coupon preview, and wishlist', async () => {
    const invalidMax = await customerAgent.post('/api/v1/cart/items').send({
      productId,
      quantity: 99,
    });
    expect(invalidMax.status).toBe(400);

    const overStock = await customerAgent.post('/api/v1/cart/items').send({
      productId,
      quantity: 20,
    });
    expect(overStock.status).toBe(409);

    const added = await customerAgent.post('/api/v1/cart/items').send({
      productId,
      quantity: 2,
    });
    expect(added.status).toBe(201);
    expect(added.body.data.subtotal).toBe(400);

    const preview = await customerAgent.post('/api/v1/cart/preview').send({
      shippingMethod: 'STANDARD',
      couponCode: 'TEST10',
    });
    expect(preview.status).toBe(200);
    expect(preview.body.data.discountAmount).toBe(40);
    expect(preview.body.data.shippingCost).toBe(0);
    expect(preview.body.data.taxAmount).toBe(28.8);
    expect(preview.body.data.totalAmount).toBe(388.8);

    const wish = await customerAgent.post('/api/v1/wishlist/items').send({ productId });
    expect(wish.status).toBe(201);
    expect(wish.body.data.length).toBe(1);
  });

  it('blocks unverified reviews from non-buyers', async () => {
    const rev = await customerAgent.post(`/api/v1/products/${productId}/reviews`).send({
      rating: 5,
      title: 'Great headphones',
      comment: 'Attempting to review without purchasing first.',
    });
    expect(rev.status).toBe(403);
    expect(rev.body.code).toBe('VERIFIED_PURCHASE_REQUIRED');
  });

  it('honestly returns 503 when Stripe credentials are not configured (never fakes payments)', async () => {
    const addr = await customerAgent.post('/api/v1/addresses').send({
      label: 'Home',
      fullName: 'Maya Lin',
      phone: '4155550142',
      streetLine1: '742 Valencia St',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94110',
      country: 'United States',
    });
    expect(addr.status).toBe(201);
    addressId = addr.body.data.id;

    const intent = await customerAgent.post('/api/v1/payments/create-intent').send({
      addressId,
      shippingMethod: 'STANDARD',
    });
    expect(intent.status).toBe(503);
    expect(intent.body.code).toBe('STRIPE_NOT_CONFIGURED');
  });

  it('returns real database metrics on admin overview and analytics', async () => {
    const ov = await adminAgent.get('/api/v1/admin/overview');
    expect(ov.status).toBe(200);
    expect(ov.body.data.totalCustomers).toBe(1);
    expect(ov.body.data.totalProducts).toBe(1);

    const an = await adminAgent.get('/api/v1/admin/analytics');
    expect(an.status).toBe(200);
    expect(Array.isArray(an.body.data.revenueSeries)).toBe(true);
  });

  it('validates newsletter subscription', async () => {
    const bad = await request(app).post('/api/v1/newsletter/subscribe').send({ email: 'invalid' });
    expect(bad.status).toBe(400);

    const good = await request(app)
      .post('/api/v1/newsletter/subscribe')
      .send({ email: 'reader@shopsphere.dev' });
    expect(good.status).toBe(201);
  });

  it('sets X-Request-Id correlation header on responses', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-request-id']).toBeTruthy();

    const echoed = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', 'req-trace-123');
    expect(echoed.headers['x-request-id']).toBe('req-trace-123');
  });

  it('atomically restores inventory and releases coupon usage when cancelling an order', async () => {
    const buyer = await prisma.user.findUniqueOrThrow({
      where: { email: 'buyer@test.shopsphere.dev' },
    });
    const coupon = await prisma.coupon.findUniqueOrThrow({ where: { code: 'TEST10' } });
    const invBefore = await prisma.inventory.findFirstOrThrow({
      where: { productId, variantId: null },
    });

    // Simulate a reserved pending order with coupon usage and decremented inventory
    await prisma.inventory.update({
      where: { id: invBefore.id },
      data: { quantity: invBefore.quantity - 1 },
    });
    await prisma.coupon.update({
      where: { id: coupon.id },
      data: { usageCount: 1 },
    });
    const pendingOrder = await prisma.order.create({
      data: {
        orderNumber: 'SS-TEST-CANCEL1',
        userId: buyer.id,
        shippingAddressSnapshot: { fullName: 'Maya Lin', city: 'SF' },
        subtotal: 200,
        discountAmount: 20,
        shippingCost: 0,
        taxAmount: 14.4,
        totalAmount: 194.4,
        couponId: coupon.id,
        couponCode: coupon.code,
        items: {
          create: {
            productId,
            productName: 'Studio Reference Headphones',
            productSlug,
            sku: 'TEST-AUD-001',
            unitPrice: 200,
            quantity: 1,
            totalPrice: 200,
          },
        },
        couponUsage: {
          create: {
            couponId: coupon.id,
            userId: buyer.id,
            discountAmount: 20,
          },
        },
      },
    });

    const track = await adminAgent
      .patch(`/api/v1/orders/admin/${pendingOrder.id}/status`)
      .send({ status: 'CONFIRMED', trackingNumber: '1ZTEST12345' });
    expect(track.status).toBe(200);
    expect(track.body.data.trackingNumber).toBe('1ZTEST12345');

    const cancelled = await customerAgent.post(`/api/v1/orders/${pendingOrder.id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');

    const invAfter = await prisma.inventory.findUniqueOrThrow({ where: { id: invBefore.id } });
    const couponAfter = await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } });
    const usageCount = await prisma.couponUsage.count({ where: { orderId: pendingOrder.id } });

    expect(invAfter.quantity).toBe(invBefore.quantity);
    expect(couponAfter.usageCount).toBe(0);
    expect(usageCount).toBe(0);
  });

  it('revokes refresh token hash in PostgreSQL on logout so refresh fails', async () => {
    const logoutRes = await customerAgent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: 'buyer@test.shopsphere.dev' },
    });
    expect(user.refreshTokenHash).toBeNull();

    const refreshRes = await customerAgent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(401);
  });
});
