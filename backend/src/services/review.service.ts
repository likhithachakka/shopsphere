import { OrderStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { buildPaginationMeta } from '../utils/helpers';

async function recomputeProductRating(productId: string) {
  const agg = await prisma.review.aggregate({
    where: { productId },
    _avg: { rating: true },
    _count: { rating: true },
  });
  await prisma.product.update({
    where: { id: productId },
    data: {
      averageRating: agg._avg.rating ? Number(agg._avg.rating.toFixed(2)) : 0,
      reviewCount: agg._count.rating,
    },
  });
}

export async function listProductReviews(productId: string, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  const [total, reviews, breakdown] = await Promise.all([
    prisma.review.count({ where: { productId } }),
    prisma.review.findMany({
      where: { productId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.review.groupBy({
      by: ['rating'],
      where: { productId },
      _count: { rating: true },
    }),
  ]);

  const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of breakdown) {
    distribution[row.rating] = row._count.rating;
  }

  return {
    items: reviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      userId: r.userId,
      authorName: `${r.user.firstName} ${r.user.lastName.charAt(0)}.`,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
    distribution,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function createReview(
  userId: string,
  productId: string,
  input: { rating: number; title: string; comment: string },
) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw NotFoundError('Product not found');

  const existing = await prisma.review.findUnique({
    where: { productId_userId: { productId, userId } },
  });
  if (existing) {
    throw ConflictError('You have already reviewed this product. You can edit your existing review.');
  }

  // Require a verified paid purchase for verified-purchase reviews
  const purchase = await prisma.orderItem.findFirst({
    where: {
      productId,
      order: {
        userId,
        paymentStatus: PaymentStatus.SUCCEEDED,
        status: {
          in: [
            OrderStatus.CONFIRMED,
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED,
          ],
        },
      },
    },
  });

  if (!purchase) {
    throw ForbiddenError(
      'Only customers with a verified purchase of this product can submit a review.',
      'VERIFIED_PURCHASE_REQUIRED',
    );
  }

  const review = await prisma.review.create({
    data: {
      productId,
      userId,
      rating: input.rating,
      title: input.title,
      comment: input.comment,
      isVerifiedPurchase: true,
    },
  });

  await recomputeProductRating(productId);
  return review;
}

export async function updateReview(
  userId: string,
  reviewId: string,
  input: { rating?: number; title?: string; comment?: string },
) {
  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review) throw NotFoundError('Review not found');
  if (review.userId !== userId) {
    throw ForbiddenError('You can only edit your own reviews');
  }

  const updated = await prisma.review.update({
    where: { id: reviewId },
    data: input,
  });
  await recomputeProductRating(review.productId);
  return updated;
}

export async function deleteReview(userId: string, isAdmin: boolean, reviewId: string) {
  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review) throw NotFoundError('Review not found');
  if (review.userId !== userId && !isAdmin) {
    throw ForbiddenError('You cannot delete this review');
  }

  await prisma.review.delete({ where: { id: reviewId } });
  await recomputeProductRating(review.productId);
}
