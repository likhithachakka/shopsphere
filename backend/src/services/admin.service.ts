import { OrderStatus, PaymentStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { buildPaginationMeta, roundMoney } from '../utils/helpers';

export async function getAdminOverview() {
  const [
    revenueAgg,
    totalOrders,
    totalCustomers,
    totalProducts,
    pendingOrders,
    lowStockItems,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: {
        paymentStatus: PaymentStatus.SUCCEEDED,
        status: { notIn: [OrderStatus.CANCELLED, OrderStatus.REFUNDED] },
      },
      _sum: { totalAmount: true },
    }),
    prisma.order.count(),
    prisma.user.count({ where: { role: Role.CUSTOMER } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.order.count({ where: { status: OrderStatus.PENDING } }),
    prisma.inventory.findMany({
      include: {
        product: { select: { id: true, name: true, slug: true, sku: true, isActive: true } },
        variant: { select: { id: true, name: true, sku: true } },
      },
      orderBy: { quantity: 'asc' },
    }),
  ]);

  const lowStock = lowStockItems.filter(
    (inv) => inv.product.isActive && inv.quantity <= inv.lowStockThreshold,
  );

  return {
    totalRevenue: roundMoney(Number(revenueAgg._sum.totalAmount ?? 0)),
    totalOrders,
    totalCustomers,
    totalProducts,
    pendingOrders,
    lowStockCount: lowStock.length,
    lowStockProducts: lowStock.slice(0, 8).map((inv) => ({
      inventoryId: inv.id,
      productId: inv.product.id,
      name: inv.product.name,
      slug: inv.product.slug,
      sku: inv.variant?.sku ?? inv.product.sku,
      variantName: inv.variant?.name ?? null,
      quantity: inv.quantity,
      threshold: inv.lowStockThreshold,
    })),
  };
}

export async function getAdminAnalytics() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [orders, bestSellers, recentOrders, orderItemsByCat] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: {
        createdAt: true,
        totalAmount: true,
        status: true,
        paymentStatus: true,
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { salesCount: 'desc' },
      take: 6,
      include: {
        category: { select: { name: true } },
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.orderItem.findMany({
      where: {
        order: { paymentStatus: PaymentStatus.SUCCEEDED },
      },
      include: {
        product: { include: { category: { select: { name: true } } } },
      },
    }),
  ]);

  // Group daily revenue and order count
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const existing = dailyMap.get(key) ?? { date: key, revenue: 0, orders: 0 };
    existing.orders += 1;
    if (
      o.paymentStatus === PaymentStatus.SUCCEEDED &&
      o.status !== OrderStatus.CANCELLED &&
      o.status !== OrderStatus.REFUNDED
    ) {
      existing.revenue = roundMoney(existing.revenue + Number(o.totalAmount));
    }
    dailyMap.set(key, existing);
  }

  // Group category revenue performance
  const categoryMap = new Map<string, { category: string; revenue: number; units: number }>();
  for (const item of orderItemsByCat) {
    const catName = item.product.category.name;
    const existing = categoryMap.get(catName) ?? { category: catName, revenue: 0, units: 0 };
    existing.revenue = roundMoney(existing.revenue + Number(item.totalPrice));
    existing.units += item.quantity;
    categoryMap.set(catName, existing);
  }

  return {
    revenueSeries: Array.from(dailyMap.values()),
    bestSellingProducts: bestSellers.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category.name,
      price: Number(p.price),
      salesCount: p.salesCount,
      revenue: roundMoney(Number(p.price) * p.salesCount),
      imageUrl: p.images[0]?.url ?? null,
    })),
    categoryPerformance: Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue),
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: `${o.user.firstName} ${o.user.lastName}`,
      customerEmail: o.user.email,
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalAmount: Number(o.totalAmount),
      createdAt: o.createdAt,
    })),
  };
}

export async function listUsersAdmin(params: { q?: string; page: number; limit: number }) {
  const where = params.q
    ? {
        OR: [
          { email: { contains: params.q, mode: 'insensitive' as const } },
          { firstName: { contains: params.q, mode: 'insensitive' as const } },
          { lastName: { contains: params.q, mode: 'insensitive' as const } },
        ],
      }
    : undefined;

  const skip = (params.page - 1) * params.limit;
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: params.limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        isActive: true,
        isEmailVerified: true,
        createdAt: true,
        orders: {
          select: { totalAmount: true, paymentStatus: true },
        },
      },
    }),
  ]);

  return {
    items: users.map((u) => ({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      role: u.role,
      isActive: u.isActive,
      isEmailVerified: u.isEmailVerified,
      createdAt: u.createdAt,
      orderCount: u.orders.length,
      totalSpent: roundMoney(
        u.orders
          .filter((o) => o.paymentStatus === PaymentStatus.SUCCEEDED)
          .reduce((s, o) => s + Number(o.totalAmount), 0),
      ),
    })),
    meta: buildPaginationMeta(params.page, params.limit, total),
  };
}

export async function getUserDetailAdmin(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      isActive: true,
      isEmailVerified: true,
      lastLoginAt: true,
      createdAt: true,
      addresses: true,
      orders: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          totalAmount: true,
          createdAt: true,
        },
      },
    },
  });
  if (!user) throw NotFoundError('Customer not found');
  return {
    ...user,
    orders: user.orders.map((o) => ({ ...o, totalAmount: Number(o.totalAmount) })),
  };
}

export async function updateUserStatusAdmin(adminId: string, targetUserId: string, isActive: boolean) {
  if (adminId === targetUserId && !isActive) {
    throw BadRequestError('Administrators cannot suspend their own account');
  }
  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isActive, ...(!isActive ? { refreshTokenHash: null } : {}) },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
    },
  });
  return updated;
}
